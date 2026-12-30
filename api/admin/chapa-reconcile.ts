import { pool, isAllowedOrigin, reject, validSession, type ApiReq, type ApiRes } from "../_server.js";
import { assertChapaConfigured, extractPaymentFields, isVerifiedPaymentSuccess, redactChapaSensitiveData, verifyPayment } from "../../lib/server/chapa.mjs";

type Req = ApiReq & { body?: unknown };

export default async function handler(req: Req, res: ApiRes) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return reject(res, 405, "Use POST."); }
  if (!isAllowedOrigin(req)) return reject(res, 403, "This request is not allowed.");
  if (!validSession(req)) return reject(res, 401, "Staff login required.");
  if (!process.env.DATABASE_URL) return reject(res, 503, "Order service is not configured.");
  try { assertChapaConfigured(); } catch { return reject(res, 503, "Chapa is not configured or enabled for this environment."); }

  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body as Record<string, unknown> : {};
  const orderId = typeof body.orderId === "string" ? body.orderId : "";
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return reject(res, 400, "Order ID is invalid.");

  const found = await pool.query(
    "SELECT pa.id,pa.order_id,pa.nonce,pa.provider_session_id,pa.expected_amount_etb,pa.status FROM public.payment_attempts pa JOIN public.orders o ON o.id=pa.order_id WHERE pa.order_id=$1 AND pa.provider='chapa' AND o.payment_method='chapa_checkout' ORDER BY pa.created_at DESC LIMIT 1",
    [orderId],
  );
  if (!found.rowCount) return reject(res, 404, "No Chapa payment attempt exists for this order.");
  const attempt = found.rows[0];
  if (attempt.status === "paid") return res.status(200).json({ verified: true, paymentStatus: "paid" });

  try {
    const reference = String(attempt.provider_session_id || attempt.nonce);
    const verification = await verifyPayment(reference);
    const fields = extractPaymentFields(verification);
    const verified = isVerifiedPaymentSuccess(fields, {
      merchantReference: String(attempt.nonce),
      amountEtb: Number(attempt.expected_amount_etb),
      paymentReference: attempt.provider_session_id || undefined,
    });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const order = await client.query(
        "SELECT id,payment_method,payment_status,status,total_etb FROM public.orders WHERE id=$1 FOR UPDATE",
        [orderId],
      );
      if (verified && order.rowCount && order.rows[0].payment_method === "chapa_checkout"
        && Number(order.rows[0].total_etb) === Number(attempt.expected_amount_etb)) {
        await client.query(
          "UPDATE public.payment_attempts SET status='paid',provider_session_id=COALESCE(provider_session_id,$2),provider_transaction_id=$3,provider_status=$4,last_verification=$5::jsonb,verified_at=now(),updated_at=now() WHERE id=$1",
          [attempt.id, fields.paymentReference, fields.processorReference, fields.paymentStatus, JSON.stringify(redactChapaSensitiveData(verification))],
        );
        if (order.rows[0].payment_status !== "paid") {
          const refundReviewRequired = ["cancelled", "declined"].includes(String(order.rows[0].status).toLowerCase());
          await client.query("UPDATE public.orders SET payment_status='paid',payment_provider_verified_at=now(),updated_at=now() WHERE id=$1", [orderId]);
          await client.query(
            "INSERT INTO public.order_events (order_id,actor_type,actor_label,event_type,message,customer_visible,metadata) VALUES ($1,'system','Chapa','payment_verified',$2,$3,$4::jsonb)",
            [orderId, refundReviewRequired ? "Chapa confirmed payment after the order was cancelled or declined. Refund review is required." : "Chapa independently verified the payment. Your order payment is confirmed.", !refundReviewRequired, JSON.stringify({ provider: "chapa", attemptId: attempt.id, transactionReference: fields.processorReference, refundReviewRequired })],
          );
        }
      } else {
        const providerStatus = String(fields.paymentStatus || "UNCONFIRMED").toUpperCase();
        const attemptStatus = ["FAILED", "BLOCKED"].includes(providerStatus) ? "failed"
          : providerStatus === "CANCELLED" ? "cancelled"
          : providerStatus === "INCOMPLETE" ? "expired"
          : "pending";
        await client.query(
          "UPDATE public.payment_attempts SET status=$2,provider_status=$3,last_verification=$4::jsonb,updated_at=now() WHERE id=$1 AND status <> 'paid'",
          [attempt.id, attemptStatus, providerStatus, JSON.stringify(redactChapaSensitiveData(verification))],
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally { client.release(); }
    return res.status(200).json({ verified, paymentStatus: verified ? "paid" : fields.paymentStatus || "unconfirmed" });
  } catch (error) {
    console.error("chapa_reconciliation_failed", error instanceof Error ? error.message : "unknown");
    return reject(res, 502, "Chapa could not confirm the payment. The order remains unpaid.");
  }
}
