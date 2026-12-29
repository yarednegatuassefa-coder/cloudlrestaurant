import { createHash } from "node:crypto";
import { pool, reject, type ApiReq, type ApiRes } from "../_server.js";
import { extractVerificationFields, isVerifiedSuccess, verifyCheckoutSession } from "../../lib/server/arifpay.mjs";

type Req = ApiReq & { body?: unknown };

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export default async function handler(req: Req, res: ApiRes) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return reject(res, 405, "Use POST."); }
  const payload = record(req.body);
  const serialized = JSON.stringify(payload);
  if (!serialized || Buffer.byteLength(serialized, "utf8") > 64 * 1024) return reject(res, 413, "Notification payload is invalid or too large.");
  if (!process.env.DATABASE_URL) return reject(res, 503, "Payment notification service is not configured.");

  const sessionId = [payload.sessionId, payload.SessionId, payload.uuid].find((value) => typeof value === "string") as string | undefined;
  const nonce = typeof payload.nonce === "string" ? payload.nonce : "";
  const eventKey = createHash("sha256").update(serialized).digest("hex");
  const client = await pool.connect();
  let attempt: Record<string, unknown> | null = null;
  let eventId: number | null = null;

  try {
    await client.query("BEGIN");
    const found = sessionId
      ? await client.query("SELECT id,order_id,nonce,provider_session_id,expected_amount_etb,status FROM public.payment_attempts WHERE provider='arifpay' AND provider_session_id=$1 FOR UPDATE", [sessionId])
      : nonce
        ? await client.query("SELECT id,order_id,nonce,provider_session_id,expected_amount_etb,status FROM public.payment_attempts WHERE provider='arifpay' AND nonce=$1 FOR UPDATE", [nonce])
        : { rowCount: 0, rows: [] as Record<string, unknown>[] };
    attempt = found.rowCount ? found.rows[0] : null;
    const inserted = await client.query(
      "INSERT INTO public.payment_attempt_events (payment_attempt_id,provider,event_key,event_type,payload) VALUES ($1,'arifpay',$2,$3,$4::jsonb) ON CONFLICT (event_key) DO NOTHING RETURNING id",
      [attempt?.id ?? null, eventKey, String(payload.transactionStatus || payload.status || "notification").slice(0, 80), serialized],
    );
    eventId = inserted.rowCount ? Number(inserted.rows[0].id) : null;
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("arifpay_webhook_persist_failed", error instanceof Error ? error.message : "unknown");
    return reject(res, 503, "Notification could not be durably recorded.");
  } finally {
    client.release();
  }

  if (!attempt || !attempt.provider_session_id || !sessionId || attempt.provider_session_id !== sessionId) {
    return res.status(200).json({ received: true, verified: false });
  }
  if (attempt.status === "paid") return res.status(200).json({ received: true, verified: true, alreadyPaid: true });

  try {
    const verification = await verifyCheckoutSession(String(attempt.provider_session_id));
    const fields = extractVerificationFields(verification);
    const expected = {
      sessionId: String(attempt.provider_session_id),
      nonce: String(attempt.nonce),
      amount: Number(attempt.expected_amount_etb),
    };
    const verified = isVerifiedSuccess(fields, expected);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "UPDATE public.payment_attempt_events SET verification_result=$2::jsonb WHERE event_key=$1",
        [eventKey, JSON.stringify({ verified, fields, providerResponse: verification })],
      );
      if (verified) {
        const locked = await client.query(
          "SELECT id,payment_method,payment_status,status,total_etb FROM public.orders WHERE id=$1 FOR UPDATE",
          [attempt.order_id],
        );
        if (locked.rowCount && locked.rows[0].payment_method === "arifpay_checkout"
          && Number(locked.rows[0].total_etb) === expected.amount
          && !["cancelled","declined"].includes(String(locked.rows[0].status))) {
          await client.query(
            "UPDATE public.payment_attempts SET status='paid',provider_transaction_id=$2,provider_status=$3,last_verification=$4::jsonb,verified_at=now(),updated_at=now() WHERE id=$1",
            [attempt.id, fields.transactionId, fields.status, JSON.stringify(verification)],
          );
          if (locked.rows[0].payment_status !== "paid") {
            await client.query(
              "UPDATE public.orders SET payment_status='paid',payment_provider_verified_at=now(),updated_at=now() WHERE id=$1",
              [attempt.order_id],
            );
            await client.query(
              "INSERT INTO public.order_events (order_id,actor_type,actor_label,event_type,message,customer_visible,metadata) VALUES ($1,'system','ArifPay','payment_verified','ArifPay independently verified the payment. Your order payment is confirmed.',true,$2::jsonb)",
              [attempt.order_id, JSON.stringify({ provider: "arifpay", attemptId: attempt.id, transactionId: fields.transactionId })],
            );
          }
        }
      } else {
        await client.query(
          "UPDATE public.payment_attempts SET status='verification_pending',provider_status=$2,last_verification=$3::jsonb,updated_at=now() WHERE id=$1 AND status <> 'paid'",
          [attempt.id, fields.status || "UNCONFIRMED", JSON.stringify(verification)],
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
    return res.status(200).json({ received: true, verified });
  } catch (error) {
    console.error("arifpay_verification_failed", error instanceof Error ? error.message : "unknown");
    return res.status(200).json({ received: true, verified: false, retryVerification: true });
  }
}
