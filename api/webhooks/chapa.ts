import { pool, reject, type ApiReq, type ApiRes } from "../_server.js";
import { buildWebhookEventKey, extractPaymentFields, isVerifiedPaymentSuccess, redactChapaSensitiveData, verifyPayment, verifyWebhookSignature, webhookModeMatches } from "../../lib/server/chapa.mjs";

type Req = ApiReq & { body?: unknown; rawBody?: Buffer | string };
type PaymentAttempt = {
  id: string; order_id: string; nonce: string; provider_session_id: string | null;
  expected_amount_etb: number; status: string;
};

export const config = { api: { bodyParser: false } };

async function readRawBody(req: Req): Promise<Buffer> {
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody;
  if (typeof req.rawBody === "string") return Buffer.from(req.rawBody, "utf8");
  const chunks: Buffer[] = [];
  let size = 0;
  const stream = req as unknown as AsyncIterable<Uint8Array>;
  for await (const chunk of stream) {
    const part = Buffer.from(chunk);
    size += part.length;
    if (size > 64 * 1024) throw new Error("too_large");
    chunks.push(part);
  }
  return Buffer.concat(chunks);
}

function statusFromProvider(value: string) {
  const status = value.toUpperCase();
  if (["FAILED", "BLOCKED"].includes(status)) return "failed";
  if (status === "CANCELLED") return "cancelled";
  if (status === "INCOMPLETE") return "expired";
  if (status === "SUCCESS") return "verification_pending";
  return "pending";
}

export default async function handler(req: Req, res: ApiRes) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return reject(res, 405, "Use POST."); }
  if (!process.env.DATABASE_URL) return reject(res, 503, "Payment notification service is not configured.");
  if (process.env.CHAPA_ENABLED !== "true") return reject(res, 503, "Chapa notification processing is disabled.");

  let rawBody: Buffer;
  try { rawBody = await readRawBody(req); }
  catch (error) { return reject(res, String(error).includes("too_large") ? 413 : 400, "Notification payload is invalid or too large."); }
  if (!rawBody.length || rawBody.length > 64 * 1024) return reject(res, 413, "Notification payload is invalid or too large.");

  const supplied = req.headers["x-chapa-signature"];
  const signature = Array.isArray(supplied) ? supplied[0] : supplied;
  try {
    if (!verifyWebhookSignature(rawBody, typeof signature === "string" ? signature : "")) {
      return reject(res, 401, "Payment notification authentication failed.");
    }
  } catch {
    return reject(res, 503, "Chapa webhook authentication is not configured.");
  }

  let payload: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBody.toString("utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid");
    payload = parsed as Record<string, unknown>;
  } catch { return reject(res, 400, "Notification payload is invalid."); }

  if (payload.webhook_type !== "payment") return res.status(200).json({ received: true, ignored: true });
  try {
    if (!webhookModeMatches(payload)) return res.status(200).json({ received: true, verified: false, environmentMismatch: true });
  } catch {
    return reject(res, 503, "Chapa environment configuration is unavailable.");
  }

  const merchantReference = typeof payload.merchant_reference === "string" ? payload.merchant_reference : "";
  const chapaReference = typeof payload.chapa_reference === "string" ? payload.chapa_reference : "";
  if (!merchantReference && !chapaReference) return res.status(200).json({ received: true, verified: false });

  const eventKey = buildWebhookEventKey(rawBody);
  const client = await pool.connect();
  let attempt: PaymentAttempt | null = null;
  try {
    await client.query("BEGIN");
    const found = await client.query(
      "SELECT id,order_id,nonce,provider_session_id,expected_amount_etb,status FROM public.payment_attempts WHERE provider='chapa' AND (($1 <> '' AND nonce=$1) OR ($2 <> '' AND provider_session_id=$2)) ORDER BY created_at DESC LIMIT 1 FOR UPDATE",
      [merchantReference, chapaReference],
    );
    attempt = found.rowCount ? found.rows[0] as PaymentAttempt : null;
    const inserted = await client.query(
      "INSERT INTO public.payment_attempt_events (payment_attempt_id,provider,event_key,event_type,payload) VALUES ($1,'chapa',$2,$3,$4::jsonb) ON CONFLICT (event_key) DO NOTHING RETURNING id",
      [attempt?.id ?? null, eventKey, String(payload.event || payload.status || "notification").slice(0, 80), JSON.stringify(redactChapaSensitiveData(payload))],
    );
    await client.query("COMMIT");
    if (!inserted.rowCount) return res.status(200).json({ received: true, duplicate: true });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("chapa_webhook_persist_failed", error instanceof Error ? error.message : "unknown");
    return reject(res, 503, "Notification could not be durably recorded.");
  } finally { client.release(); }

  if (!attempt) return res.status(200).json({ received: true, verified: false });
  if (attempt.status === "paid") return res.status(200).json({ received: true, verified: true, alreadyPaid: true });

  try {
    const verificationReference = chapaReference || attempt.provider_session_id || merchantReference;
    const verification = await verifyPayment(verificationReference);
    const fields = extractPaymentFields(verification);
    const expected = {
      merchantReference: attempt.nonce,
      amountEtb: Number(attempt.expected_amount_etb),
      paymentReference: chapaReference || attempt.provider_session_id || undefined,
    };
    const verified = isVerifiedPaymentSuccess(fields, expected);
    const attemptStatus = verified ? "paid" : statusFromProvider(fields.paymentStatus);
    const tx = await pool.connect();
    try {
      await tx.query("BEGIN");
      await tx.query(
        "UPDATE public.payment_attempt_events SET verification_result=$2::jsonb WHERE event_key=$1",
        [eventKey, JSON.stringify({ verified, fields, providerResponse: redactChapaSensitiveData(verification) })],
      );
      if (verified) {
        const orderResult = await tx.query(
          "SELECT id,payment_method,payment_status,status,total_etb FROM public.orders WHERE id=$1 FOR UPDATE",
          [attempt.order_id],
        );
        if (orderResult.rowCount && orderResult.rows[0].payment_method === "chapa_checkout"
          && Number(orderResult.rows[0].total_etb) === Number(attempt.expected_amount_etb)) {
          await tx.query(
            "UPDATE public.payment_attempts SET status='paid',provider_session_id=COALESCE(provider_session_id,$2),provider_transaction_id=$3,provider_status=$4,last_verification=$5::jsonb,verified_at=now(),updated_at=now() WHERE id=$1",
            [attempt.id, fields.paymentReference, fields.processorReference, fields.paymentStatus, JSON.stringify(redactChapaSensitiveData(verification))],
          );
          if (orderResult.rows[0].payment_status !== "paid") {
            const refundReviewRequired = ["cancelled", "declined"].includes(String(orderResult.rows[0].status).toLowerCase());
            await tx.query(
              "UPDATE public.orders SET payment_status='paid',payment_provider_verified_at=now(),updated_at=now() WHERE id=$1",
              [attempt.order_id],
            );
            await tx.query(
              "INSERT INTO public.order_events (order_id,actor_type,actor_label,event_type,message,customer_visible,metadata) VALUES ($1,'system','Chapa','payment_verified',$2,$3,$4::jsonb)",
              [attempt.order_id, refundReviewRequired ? "Chapa confirmed payment after the order was cancelled or declined. Refund review is required." : "Chapa independently verified the payment. Your order payment is confirmed.", !refundReviewRequired, JSON.stringify({ provider: "chapa", attemptId: attempt.id, transactionReference: fields.processorReference, refundReviewRequired })],
            );
          } else {
            await tx.query(
              "INSERT INTO public.order_events (order_id,actor_type,actor_label,event_type,message,customer_visible,metadata) VALUES ($1,'system','Chapa','payment_provider_event','An additional Chapa payment was verified for an order already paid. Review for duplicate settlement/refund.',false,$2::jsonb)",
              [attempt.order_id, JSON.stringify({ provider: "chapa", attemptId: attempt.id, duplicatePayment: true })],
            );
          }
        } else {
          await tx.query(
            "UPDATE public.payment_attempts SET status='verification_pending',provider_status='ORDER_MISMATCH',last_verification=$2::jsonb,updated_at=now() WHERE id=$1 AND status <> 'paid'",
            [attempt.id, JSON.stringify({ providerResponse: redactChapaSensitiveData(verification), orderMismatch: true })],
          );
        }
      } else {
        await tx.query(
          "UPDATE public.payment_attempts SET status=$2,provider_status=$3,last_verification=$4::jsonb,updated_at=now() WHERE id=$1 AND status <> 'paid'",
          [attempt.id, attemptStatus, fields.paymentStatus || "UNCONFIRMED", JSON.stringify(redactChapaSensitiveData(verification))],
        );
      }
      await tx.query("COMMIT");
    } catch (error) {
      await tx.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally { tx.release(); }
    return res.status(200).json({ received: true, verified });
  } catch (error) {
    console.error("chapa_verification_failed", error instanceof Error ? error.message : "unknown");
    return res.status(200).json({ received: true, verified: false, retryVerification: true });
  }
}
