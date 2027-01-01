import { pool, isAllowedOrigin, reject, validSession, type ApiReq, type ApiRes } from "../../_server.js";
import { enqueueNotification, enqueueSms } from "../../../lib/server/notifications.mjs";
import { dispatchSmsOutbox } from "../../../lib/server/dispatch-sms.mjs";
import { shouldSendTransactionalStatusSms } from "../../../lib/server/notification-policy.mjs";
import { dispatchExpoOrderUpdate } from "../../../lib/server/expo-push.mjs";

const transitions: Record<string, string[]> = {
  received: ["confirmed", "needs_clarification", "declined", "cancelled"],
  needs_clarification: ["confirmed", "declined", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready_for_pickup", "out_for_delivery", "cancelled"],
  ready_for_pickup: ["completed", "cancelled"],
  out_for_delivery: ["delivered", "cancelled"],
  delivered: ["completed"],
  completed: [], declined: [], cancelled: [],
};
const customerMessages: Record<string, string> = {
  confirmed: "Your order is confirmed by Cloud L.", preparing: "Cloud L is preparing your order.",
  ready_for_pickup: "Your order is ready for pickup.", out_for_delivery: "Your order is on the way.",
  delivered: "Your order has been delivered.", completed: "Your order is complete.",
  declined: "Cloud L is unable to accept this order. Please contact us for assistance.",
  cancelled: "This order has been cancelled. Please contact Cloud L if you have questions.",
};

type RouteReq = ApiReq & { query?: Record<string, string | string[] | undefined> };
export default async function handler(req: RouteReq, res: ApiRes) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "PATCH") { res.setHeader("Allow", "PATCH"); return reject(res, 405, "Use PATCH."); }
  if (!isAllowedOrigin(req)) return reject(res, 403, "This request is not allowed.");
  if (!validSession(req)) return reject(res, 401, "Staff login required.");
  if (!process.env.DATABASE_URL) return reject(res, 503, "Order service is not configured.");
  const orderId = Array.isArray(req.query?.id) ? req.query?.id[0] : req.query?.id;
  if (!orderId || !/^[0-9a-f-]{36}$/i.test(orderId)) return reject(res, 400, "Order ID is invalid.");
  const body = req.body && typeof req.body === "object" ? req.body as Record<string, unknown> : {};
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (body.entityType === "reservation") {
      const reservationResult = await client.query(
        "SELECT id, public_reference, customer_phone, wants_sms_updates, status FROM public.reservations WHERE id=$1 FOR UPDATE",
        [orderId],
      );
      if (!reservationResult.rowCount) { await client.query("ROLLBACK"); return reject(res, 404, "Reservation request not found."); }
      const reservation = reservationResult.rows[0];
      const next = typeof body.status === "string" ? body.status : "";
      const allowed: Record<string, string[]> = {
        requested: ["confirmed", "declined", "cancelled"],
        confirmed: ["cancelled", "completed"],
        declined: [], cancelled: [], completed: [],
      };
      if (!allowed[reservation.status]?.includes(next)) {
        await client.query("ROLLBACK");
        return reject(res, 409, "That reservation status change is not allowed.");
      }
      const staffNotes = typeof body.staffNotes === "string" ? body.staffNotes.trim().slice(0, 1000) : "";
      const tableLabel = typeof body.tableLabel === "string" ? body.tableLabel.trim().slice(0, 80) : "";
      await client.query(
        "UPDATE public.reservations SET status=$2, staff_notes=$3, table_label=COALESCE(NULLIF($4,''),table_label), confirmed_at=CASE WHEN $2='confirmed' THEN now() ELSE confirmed_at END, updated_at=now() WHERE id=$1",
        [orderId, next, staffNotes, tableLabel],
      );
      const messages: Record<string, string> = {
        confirmed: "Your Cloud L table reservation has been confirmed.",
        declined: "Cloud L is unable to confirm this table request. Please contact us to discuss alternatives.",
        cancelled: "Your Cloud L table reservation has been cancelled.",
        completed: "Thank you for visiting Cloud L. We hope to see you again.",
      };
      const message = messages[next] || "Your Cloud L reservation has been updated.";
      await client.query(
        "INSERT INTO public.reservation_events (reservation_id, actor_type, event_type, status, message) VALUES ($1,'staff','status_changed',$2,$3)",
        [orderId, next, message],
      );
      if (reservation.wants_sms_updates && ["confirmed", "declined", "cancelled"].includes(next)) {
        await enqueueNotification(client, {
          entityType: "reservation",
          entityId: orderId,
          reservationId: orderId,
          channel: "sms",
          purpose: "reservation",
          eventKey: "reservation-status:" + orderId + ":" + next,
          recipient: reservation.customer_phone,
          message: "Cloud L reservation " + reservation.public_reference + ": " + message,
        });
      }
      await client.query("COMMIT");
      if (reservation.wants_sms_updates && ["confirmed", "declined", "cancelled"].includes(next) && process.env.SMS_PROVIDER === "uplink" && process.env.UPLINK_SMS_ENABLED === "true") {
        await dispatchSmsOutbox(pool, 1, "reservation-status:" + orderId + ":" + next).catch((error) => console.error("sms_immediate_dispatch_failed", error instanceof Error ? error.message : "unknown"));
      }
      return res.status(200).json({ status: next });
    }

    const found = await client.query("SELECT id, public_reference, customer_phone, wants_sms_updates, status, fulfillment, payment_method, payment_destination_snapshot, payment_status, subtotal_etb, delivery_zone_id FROM public.orders WHERE id=$1 FOR UPDATE", [orderId]);
    if (!found.rowCount) { await client.query("ROLLBACK"); return reject(res, 404, "Order not found."); }
    const order = found.rows[0];
    if (body.action === "verify-payment") {
      if (order.status === "cancelled" || order.status === "declined") { await client.query("ROLLBACK"); return reject(res, 409, "A cancelled or declined order cannot be marked paid."); }
      if (order.payment_method === "cash" || ["arifpay_checkout", "chapa_checkout"].includes(order.payment_method) || order.payment_status !== "submitted" || body.confirmed !== true) { await client.query("ROLLBACK"); return reject(res, 409, "Only a submitted manual transfer can be marked paid, after checking the matching receiving account."); }
      await client.query("UPDATE public.orders SET payment_status='paid', staff_payment_verified_at=now(), updated_at=now() WHERE id=$1", [orderId]);
      await client.query("INSERT INTO public.order_events (order_id, actor_type, actor_label, event_type, message, customer_visible) VALUES ($1,'staff','Cloud L staff','payment_verified','Manual payment verified by Cloud L staff.',true)", [orderId]);
      if (order.wants_sms_updates) {
        await enqueueSms(client, { orderId, eventKey: "payment-verified:" + orderId, recipient: order.customer_phone, message: "Cloud L: payment for order " + order.public_reference + " has been verified. Thank you." });
      }
      await client.query("COMMIT");
      if (order.wants_sms_updates && process.env.SMS_PROVIDER === "uplink" && process.env.UPLINK_SMS_ENABLED === "true") {
        await dispatchSmsOutbox(pool, 1, "payment-verified:" + orderId).catch((error) => console.error("sms_immediate_dispatch_failed", error instanceof Error ? error.message : "unknown"));
      }
      return res.status(200).json({ paymentStatus: "paid" });
    }
    const next = typeof body.status === "string" ? body.status : "";
    if (!transitions[order.status]?.includes(next)) { await client.query("ROLLBACK"); return reject(res, 409, "That status change is not allowed from the current state."); }
    if (next === "preparing" && order.payment_method !== "cash" && order.payment_status !== "paid") { await client.query("ROLLBACK"); return reject(res, 409, "Verify the manual transfer before starting preparation."); }
    const clarificationMessage = typeof body.message === "string" ? body.message.trim() : "";
    if (next === "needs_clarification" && (clarificationMessage.length < 5 || clarificationMessage.length > 500)) {
      await client.query("ROLLBACK");
      return reject(res, 400, "Enter a customer-facing clarification message between 5 and 500 characters.");
    }
    let deliveryFee: number | null = null;
    let total: number | null = null;
    let eta: string | null = null;
    if (next === "confirmed") {
      if (order.fulfillment === "delivery") {
        if (order.delivery_zone_id) {
          const zone = await client.query("SELECT delivery_fee_etb FROM public.delivery_zones WHERE id=$1 AND is_active=true", [order.delivery_zone_id]);
          if (!zone.rowCount) { await client.query("ROLLBACK"); return reject(res, 409, "The assigned delivery zone is no longer active. Reassign the order before confirming."); }
          deliveryFee = Number(zone.rows[0].delivery_fee_etb);
        } else {
          deliveryFee = Number(body.deliveryFeeEtb);
          if (!Number.isInteger(deliveryFee) || deliveryFee < 0 || deliveryFee > 10_000) { await client.query("ROLLBACK"); return reject(res, 400, "Set the delivery fee (use 0 if delivery is free) before confirming."); }
        }
      }
      total = Number(order.subtotal_etb) + (deliveryFee ?? 0);
      const minutes = Number(body.estimatedMinutes);
      if (Number.isInteger(minutes) && minutes >= 1 && minutes <= 240) eta = new Date(Date.now() + minutes * 60_000).toISOString();
      await client.query(
        "UPDATE public.orders SET status='confirmed', delivery_fee_etb=$2, total_etb=$3, estimated_ready_at=$4, payment_status=CASE WHEN payment_method <> 'cash' THEN 'awaiting_transfer' ELSE payment_status END, updated_at=now() WHERE id=$1",
        [orderId, deliveryFee, total, eta],
      );
    } else {
      await client.query("UPDATE public.orders SET status=$2, updated_at=now() WHERE id=$1", [orderId, next]);
    }
    const message = next === "needs_clarification" ? clarificationMessage : customerMessages[next] || "Your Cloud L order has been updated.";
    await client.query("INSERT INTO public.order_events (order_id, actor_type, actor_label, event_type, status, message, customer_visible) VALUES ($1,'staff','Cloud L staff','status_changed',$2,$3,true)", [orderId, next, message]);
    if (order.wants_sms_updates && shouldSendTransactionalStatusSms(next)) {
      await enqueueSms(client, { orderId, eventKey: "status:" + orderId + ":" + next, recipient: order.customer_phone, message: "Cloud L order " + order.public_reference + ": " + message });
    }
    await client.query("COMMIT");
    if (order.wants_sms_updates && shouldSendTransactionalStatusSms(next) && process.env.SMS_PROVIDER === "uplink" && process.env.UPLINK_SMS_ENABLED === "true") {
      await dispatchSmsOutbox(pool, 1, "status:" + orderId + ":" + next).catch((error) => console.error("sms_immediate_dispatch_failed", error instanceof Error ? error.message : "unknown"));
    }
    await dispatchExpoOrderUpdate(pool, orderId, order.public_reference, next, message).catch((error) => console.error("expo_push_dispatch_failed", error instanceof Error ? error.message : "unknown"));
    return res.status(200).json({ status: next, totalEtb: total, deliveryFeeEtb: deliveryFee, estimatedReadyAt: eta });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("staff_order_update_failed", error instanceof Error ? error.message : "unknown");
    return reject(res, 503, "The order could not be updated. Please retry.");
  } finally { client.release(); }
}
