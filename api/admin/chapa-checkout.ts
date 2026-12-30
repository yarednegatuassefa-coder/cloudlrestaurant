import { randomUUID } from "node:crypto";
import { pool, isAllowedOrigin, reject, validSession, type ApiReq, type ApiRes } from "../_server.js";
import { assertChapaConfigured, createHostedPayment, createMerchantReference, redactChapaSensitiveData } from "../../lib/server/chapa.mjs";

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

  const client = await pool.connect();
  let attemptId = "";
  let merchantReference = "";
  let orderReference = "";
  let customerName = "";
  let phone = "";
  let totalEtb = 0;
  try {
    await client.query("BEGIN");
    const found = await client.query(
      "SELECT id,public_reference,status,payment_method,payment_status,customer_name,customer_phone,total_etb FROM public.orders WHERE id=$1 FOR UPDATE",
      [orderId],
    );
    if (!found.rowCount) { await client.query("ROLLBACK"); return reject(res, 404, "Order not found."); }
    const order = found.rows[0];
    if (order.status !== "confirmed" || order.payment_method !== "chapa_checkout" || order.payment_status !== "awaiting_transfer") {
      await client.query("ROLLBACK");
      return reject(res, 409, "Only a confirmed order assigned to Chapa and awaiting payment can start checkout.");
    }
    totalEtb = Number(order.total_etb);
    if (!Number.isSafeInteger(totalEtb) || totalEtb <= 0) { await client.query("ROLLBACK"); return reject(res, 409, "The confirmed order total is invalid."); }

    const existing = await client.query(
      "SELECT id,nonce,payment_url,status,expires_at FROM public.payment_attempts WHERE order_id=$1 AND provider='chapa' AND status IN ('creating','create_unknown','created','pending','verification_pending') ORDER BY created_at DESC LIMIT 1 FOR UPDATE",
      [orderId],
    );
    if (existing.rowCount) {
      const current = existing.rows[0];
      await client.query("COMMIT");
      if (current.expires_at && new Date(current.expires_at).getTime() <= Date.now()) {
        return reject(res, 409, "The existing Chapa checkout may have expired. Reconcile its status before creating another session.");
      }
      if (current.payment_url && ["created","pending","verification_pending"].includes(current.status)) {
        return res.status(200).json({ paymentUrl: current.payment_url, reused: true });
      }
      return reject(res, 409, "A Chapa payment session is already being created or requires reconciliation. Do not retry blindly.");
    }

    attemptId = randomUUID();
    merchantReference = createMerchantReference();
    orderReference = String(order.public_reference);
    customerName = String(order.customer_name);
    phone = String(order.customer_phone);
    await client.query(
      "INSERT INTO public.payment_attempts (id,order_id,provider,nonce,expected_amount_etb,currency,status) VALUES ($1,$2,'chapa',$3,$4,'ETB','creating')",
      [attemptId, orderId, merchantReference, totalEtb],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("chapa_attempt_prepare_failed", error instanceof Error ? error.message : "unknown");
    return reject(res, 503, "The Chapa payment attempt could not be prepared.");
  } finally {
    client.release();
  }

  try {
    const created = await createHostedPayment({
      orderId, orderReference, customerName, phone, totalEtb,
      merchantReference, idempotencyKey: attemptId,
    });
    await pool.query(
      "UPDATE public.payment_attempts SET provider_session_id=$2,payment_url=$3,status='created',create_response=$4::jsonb,expires_at=$5,updated_at=now() WHERE id=$1 AND status='creating'",
      [attemptId, created.paymentReference, created.checkoutUrl, JSON.stringify(redactChapaSensitiveData(created.response)), created.expiresAt],
    );
    await pool.query(
      "INSERT INTO public.order_events (order_id,actor_type,actor_label,event_type,message,customer_visible,metadata) VALUES ($1,'system','Chapa','payment_provider_event','Chapa hosted checkout session created. Payment is not yet confirmed.',true,$2::jsonb)",
      [orderId, JSON.stringify({ provider: "chapa", attemptId })],
    );
    return res.status(201).json({ paymentUrl: created.checkoutUrl, expiresAt: created.expiresAt });
  } catch (error) {
    await pool.query(
      "UPDATE public.payment_attempts SET status='create_unknown',updated_at=now() WHERE id=$1 AND status='creating'",
      [attemptId],
    ).catch(() => undefined);
    console.error("chapa_session_create_failed", error instanceof Error ? error.message : "unknown");
    return reject(res, 502, "Chapa did not return a confirmed checkout session. The attempt is held for reconciliation; do not retry blindly.");
  }
}
