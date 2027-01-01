import { pool, isAllowedOrigin, reject, validSession, type ApiReq, type ApiRes } from "../_server.js";
import { classifyVerificationAttempt, extractVerificationFields, isOrderEligibleForPaymentConfirmation, isVerifiedSuccess, requiresArifPayRefundReview, safeHttpsUrl, redactArifPaySensitiveData, verifyCheckoutByNonce, verifyCheckoutSession } from "../../lib/server/arifpay.mjs";

type Req = ApiReq & { body?: unknown };

export default async function handler(req: Req, res: ApiRes) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return reject(res, 405, "Use POST."); }
  if (!isAllowedOrigin(req)) return reject(res, 403, "This request is not allowed.");
  if (!validSession(req)) return reject(res, 401, "Staff login required.");
  if (!process.env.DATABASE_URL) return reject(res, 503, "Order service is not configured.");

  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body as Record<string, unknown> : {};
  const orderId = typeof body.orderId === "string" ? body.orderId : "";
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return reject(res, 400, "Order ID is invalid.");

  const found = await pool.query(
    "SELECT pa.id,pa.order_id,pa.nonce,pa.provider_session_id,pa.expected_amount_etb,pa.status FROM public.payment_attempts pa JOIN public.orders o ON o.id=pa.order_id WHERE pa.order_id=$1 AND pa.provider='arifpay' AND o.payment_method='arifpay_checkout' ORDER BY pa.created_at DESC LIMIT 1",
    [orderId],
  );
  if (!found.rowCount) return reject(res, 404, "No ArifPay payment attempt exists for this order.");
  const attempt = found.rows[0];
  if (attempt.status === "paid") return res.status(200).json({ verified: true, paymentStatus: "paid" });

  try {
    let sessionId = attempt.provider_session_id as string | null;
    if (!sessionId) {
      const nonceLookup = await verifyCheckoutByNonce(String(attempt.nonce));
      const nonceFields = extractVerificationFields(nonceLookup);
      if (typeof nonceFields.sessionId !== "string" || !nonceFields.sessionId) {
        await pool.query(
          "UPDATE public.payment_attempts SET status='verification_pending',last_verification=$2::jsonb,updated_at=now() WHERE id=$1",
          [attempt.id, JSON.stringify(redactArifPaySensitiveData(nonceLookup))],
        );
        return res.status(200).json({ verified: false, state: "nonce_lookup_inconclusive" });
      }
      sessionId = nonceFields.sessionId;
      const nonceData = nonceLookup && typeof nonceLookup === "object" ? nonceLookup.data || {} : {};
      const recoveredPaymentUrl = safeHttpsUrl(nonceData.paymentUrl || nonceData.approvalUrl);
      await pool.query(
        "UPDATE public.payment_attempts SET provider_session_id=$2,payment_url=COALESCE(payment_url,$3),status='pending',updated_at=now() WHERE id=$1",
        [attempt.id, sessionId, recoveredPaymentUrl],
      );
    }

    const verification = await verifyCheckoutSession(sessionId);
    const fields = extractVerificationFields(verification);
    const verified = isVerifiedSuccess(fields, {
      sessionId,
      nonce: String(attempt.nonce),
      amount: Number(attempt.expected_amount_etb),
    });
    const attemptStatus = classifyVerificationAttempt(fields, verified);

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const order = await client.query(
        "SELECT id,payment_method,payment_status,status,total_etb FROM public.orders WHERE id=$1 FOR UPDATE",
        [orderId],
      );
      if (!order.rowCount || !isOrderEligibleForPaymentConfirmation(order.rows[0], attempt.expected_amount_etb)) {
        await client.query("ROLLBACK");
        return reject(res, 409, "Order/payment attempt no longer matches the provider amount.");
      }
      await client.query(
        "UPDATE public.payment_attempts SET status=$2,provider_status=$3,provider_transaction_id=$4,last_verification=$5::jsonb,verified_at=CASE WHEN $2='paid' THEN now() ELSE verified_at END,updated_at=now() WHERE id=$1",
        [attempt.id, attemptStatus, fields.status || "UNCONFIRMED", fields.transactionId, JSON.stringify(redactArifPaySensitiveData(verification))],
      );
      if (verified && order.rows[0].payment_status !== "paid") {
        const refundReviewRequired = requiresArifPayRefundReview(order.rows[0].status);
        await client.query("UPDATE public.orders SET payment_status='paid',payment_provider_verified_at=now(),updated_at=now() WHERE id=$1", [orderId]);
        await client.query(
          "INSERT INTO public.order_events (order_id,actor_type,actor_label,event_type,message,customer_visible,metadata) VALUES ($1,'system','ArifPay','payment_verified',$2,$3,$4::jsonb)",
          [orderId, refundReviewRequired ? "ArifPay confirmed payment after the order was cancelled or declined. Refund review is required." : "ArifPay independently verified the payment. Your order payment is confirmed.", !refundReviewRequired, JSON.stringify({ provider: "arifpay", attemptId: attempt.id, transactionId: fields.transactionId, reconciliation: true, refundReviewRequired })],
        );
      } else if (verified) {
        await client.query(
          "INSERT INTO public.order_events (order_id,actor_type,actor_label,event_type,message,customer_visible,metadata) VALUES ($1,'system','ArifPay','payment_provider_event','An additional ArifPay payment was verified for an order already paid. Review for duplicate settlement/refund.',false,$2::jsonb)",
          [orderId, JSON.stringify({ provider: "arifpay", attemptId: attempt.id, transactionId: fields.transactionId, duplicatePayment: true, reconciliation: true })],
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
    return res.status(200).json({ verified, paymentStatus: verified ? "paid" : attemptStatus, providerStatus: fields.status || "UNCONFIRMED" });
  } catch (error) {
    console.error("arifpay_reconciliation_failed", error instanceof Error ? error.message : "unknown");
    return reject(res, 502, "ArifPay could not verify this attempt. It remains unpaid; retry reconciliation later.");
  }
}
