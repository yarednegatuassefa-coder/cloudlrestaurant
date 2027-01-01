import { timingSafeEqual } from "node:crypto";
import { pool, reject, type ApiReq, type ApiRes } from "../_server.js";
import { buildWebhookEventKey, redactArifPaySensitiveData, classifyVerificationAttempt, extractVerificationFields, isOrderEligibleForPaymentConfirmation, isVerifiedSuccess, requiresArifPayRefundReview, resolveArifPayWebhookHeaderName, verifyCheckoutSession } from "../../lib/server/arifpay.mjs";

type Req = ApiReq & { body?: unknown };


function webhookAuthorized(req: Req) {
  if (process.env.ARIFPAY_ENV !== "production") return true;
  const secret = process.env.ARIFPAY_WEBHOOK_TOKEN || "";
  const headerName = resolveArifPayWebhookHeaderName(process.env.ARIFPAY_WEBHOOK_HEADER_NAME);
  if (!headerName) return false;
  const suppliedHeader = req.headers[headerName];
  const supplied = Array.isArray(suppliedHeader) ? suppliedHeader[0] : suppliedHeader;
  if (!secret || typeof supplied !== "string") return false;
  const left = Buffer.from(supplied);
  const right = Buffer.from(secret);
  return left.length === right.length && timingSafeEqual(left, right);
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export default async function handler(req: Req, res: ApiRes) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return reject(res, 405, "Use POST."); }
  if (!webhookAuthorized(req)) return reject(res, 401, "Payment notification authentication failed.");
  const payload = record(req.body);
  const serialized = JSON.stringify(payload);
  const auditPayload = JSON.stringify(redactArifPaySensitiveData(payload));
  if (!serialized || Buffer.byteLength(serialized, "utf8") > 64 * 1024) return reject(res, 413, "Notification payload is invalid or too large.");
  if (!process.env.DATABASE_URL) return reject(res, 503, "Payment notification service is not configured.");

  const callbackData = record(payload.data);
  const sessionId = [payload.sessionId, payload.SessionId, payload.uuid, callbackData.sessionId, callbackData.SessionId, callbackData.uuid].find((value) => typeof value === "string") as string | undefined;
  const nonceValue = payload.nonce ?? callbackData.nonce;
  const nonce = typeof nonceValue === "string" ? nonceValue : "";
  const eventKey = buildWebhookEventKey(payload);
  const client = await pool.connect();
  let attempt: Record<string, unknown> | null = null;

  try {
    await client.query("BEGIN");
    const found = sessionId
      ? await client.query("SELECT id,order_id,nonce,provider_session_id,expected_amount_etb,status FROM public.payment_attempts WHERE provider='arifpay' AND provider_session_id=$1 FOR UPDATE", [sessionId])
      : nonce
        ? await client.query("SELECT id,order_id,nonce,provider_session_id,expected_amount_etb,status FROM public.payment_attempts WHERE provider='arifpay' AND nonce=$1 FOR UPDATE", [nonce])
        : { rowCount: 0, rows: [] as Record<string, unknown>[] };
    attempt = found.rowCount ? found.rows[0] : null;
    await client.query(
      "INSERT INTO public.payment_attempt_events (payment_attempt_id,provider,event_key,event_type,payload) VALUES ($1,'arifpay',$2,$3,$4::jsonb) ON CONFLICT (event_key) DO NOTHING RETURNING id",
      [attempt?.id ?? null, eventKey, String(payload.transactionStatus || payload.status || "notification").slice(0, 80), auditPayload],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("arifpay_webhook_persist_failed", error instanceof Error ? error.message : "unknown");
    return reject(res, 503, "Notification could not be durably recorded.");
  } finally {
    client.release();
  }

  if (!attempt || !attempt.provider_session_id || (sessionId && attempt.provider_session_id !== sessionId)) {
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
    const attemptStatus = classifyVerificationAttempt(fields, verified);
    let paymentConfirmed = false;
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "UPDATE public.payment_attempt_events SET verification_result=$2::jsonb WHERE event_key=$1",
        [eventKey, JSON.stringify({ verified, fields, providerResponse: redactArifPaySensitiveData(verification) })],
      );
      if (verified) {
        const locked = await client.query(
          "SELECT id,payment_method,payment_status,status,total_etb FROM public.orders WHERE id=$1 FOR UPDATE",
          [attempt.order_id],
        );
        if (locked.rowCount && isOrderEligibleForPaymentConfirmation(locked.rows[0], expected.amount)) {
          await client.query(
            "UPDATE public.payment_attempts SET status='paid',provider_transaction_id=$2,provider_status=$3,last_verification=$4::jsonb,verified_at=now(),updated_at=now() WHERE id=$1",
            [attempt.id, fields.transactionId, fields.status, JSON.stringify(redactArifPaySensitiveData(verification))],
          );
          paymentConfirmed = true;
          if (locked.rows[0].payment_status !== "paid") {
            const refundReviewRequired = requiresArifPayRefundReview(locked.rows[0].status);
            await client.query(
              "UPDATE public.orders SET payment_status='paid',payment_provider_verified_at=now(),updated_at=now() WHERE id=$1",
              [attempt.order_id],
            );
            await client.query(
              "INSERT INTO public.order_events (order_id,actor_type,actor_label,event_type,message,customer_visible,metadata) VALUES ($1,'system','ArifPay','payment_verified',$2,$3,$4::jsonb)",
              [attempt.order_id, refundReviewRequired ? "ArifPay confirmed payment after the order was cancelled or declined. Refund review is required." : "ArifPay independently verified the payment. Your order payment is confirmed.", !refundReviewRequired, JSON.stringify({ provider: "arifpay", attemptId: attempt.id, transactionId: fields.transactionId, refundReviewRequired })],
            );
          } else {
            await client.query(
              "INSERT INTO public.order_events (order_id,actor_type,actor_label,event_type,message,customer_visible,metadata) VALUES ($1,'system','ArifPay','payment_provider_event','An additional ArifPay payment was verified for an order already paid. Review for duplicate settlement/refund.',false,$2::jsonb)",
              [attempt.order_id, JSON.stringify({ provider: "arifpay", attemptId: attempt.id, transactionId: fields.transactionId, duplicatePayment: true })],
            );
          }
        } else {
          await client.query(
            "UPDATE public.payment_attempts SET status='verification_pending',provider_status=$2,last_verification=$3::jsonb,updated_at=now() WHERE id=$1 AND status <> 'paid'",
            [attempt.id, fields.status || "UNMATCHED_ORDER", JSON.stringify({ providerResponse: redactArifPaySensitiveData(verification), orderMismatch: true })],
          );
        }
      } else {
        await client.query(
          "UPDATE public.payment_attempts SET status=$2,provider_status=$3,last_verification=$4::jsonb,updated_at=now() WHERE id=$1 AND status <> 'paid'",
          [attempt.id, attemptStatus, fields.status || "UNCONFIRMED", JSON.stringify(redactArifPaySensitiveData(verification))],
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
    return res.status(200).json({ received: true, verified: paymentConfirmed });
  } catch (error) {
    console.error("arifpay_verification_failed", error instanceof Error ? error.message : "unknown");
    return res.status(200).json({ received: true, verified: false, retryVerification: true });
  }
}
