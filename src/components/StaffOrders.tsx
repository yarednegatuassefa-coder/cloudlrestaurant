import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import "../site.css";
import StaffPaymentSettings from "./StaffPaymentSettings";
import StaffMenuAvailability from "./StaffMenuAvailability";
import StaffDeliveryIntelligence from "./StaffDeliveryIntelligence";

type StaffItem = { name: string; size: string | null; quantity: number; lineTotalEtb: number };
type StaffReservation = { id: string; public_reference: string; customer_name: string; customer_phone: string; party_size: number; requested_for: string; notes: string; status: string; table_label: string | null; staff_notes: string; wants_sms_updates: boolean; created_at: string; confirmed_at: string | null };
type PaymentSnapshot = { id: string; label: string; payment_type: "cash" | "manual_transfer" | "online_payment"; bank_name?: string | null; recipient_name?: string | null; phone_number?: string | null; account_number?: string | null; merchant_id?: string | null; instructions?: string | null; qr_code_data_url?: string | null };
type StaffOrder = {
  id: string; public_reference: string; created_at: string; status: string; payment_method: string; payment_status: string; arifpay_attempt_status?: string | null; chapa_attempt_status?: string | null;
  customer_name: string; customer_phone: string; fulfillment: string; delivery_address: string | null; delivery_landmark: string | null;
  delivery_notes: string | null; delivery_latitude: number | string | null; delivery_longitude: number | string | null; delivery_zone_id: string | null; delivery_zone_name: string | null; special_instructions: string | null; guest_count: number | null; table_number: string | null; subtotal_etb: number; delivery_fee_etb: number | null;
  total_etb: number | null; estimated_ready_at: string | null; wants_whatsapp_updates: boolean; wants_sms_updates: boolean; wants_sms_marketing: boolean;
  customer_payment_reference: string | null; clarification_message: string | null; feedback?: { rating: number; comment: string; created_at: string } | null; payment_destination_snapshot?: PaymentSnapshot | null; items: StaffItem[];
};
const money = (value: number) => Number(value).toLocaleString("en-US");
const statusName: Record<string, string> = { received: "New · needs review", needs_clarification: "Needs clarification · awaiting customer", confirmed: "Confirmed", preparing: "Preparing", ready_for_pickup: "Ready for pickup", out_for_delivery: "Out for delivery", delivered: "Delivered", completed: "Complete", declined: "Declined", cancelled: "Cancelled" };

const nextActions: Record<string, [string, string][]> = { received: [["confirmed", "Confirm order"], ["declined", "Decline"]], needs_clarification: [["confirmed", "Confirm order"], ["declined", "Decline"]], confirmed: [["preparing", "Start preparing"]], preparing: [["ready_for_pickup", "Mark ready for pickup"], ["out_for_delivery", "Send out for delivery"]], ready_for_pickup: [["completed", "Complete order"]], out_for_delivery: [["delivered", "Mark delivered"]], delivered: [["completed", "Complete order"]] };

function whatsappText(order: StaffOrder) {
  const status = statusName[order.status] || order.status;
  const clarification = order.status === "needs_clarification" && order.clarification_message ? `We need you to clarify: ${order.clarification_message}. ` : "";
  return `Hello ${order.customer_name}, Cloud L order ${order.public_reference}: ${status}. ${clarification}Please use your private tracking link for the latest details. Reply here if you need help.`;
}

export default function StaffOrders() {
  const [password, setPassword] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [reservations, setReservations] = useState<StaffReservation[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const lastSeen = useRef<string[]>([]);
  const [feeById, setFeeById] = useState<Record<string, string>>({});
  const [routeById, setRouteById] = useState<Record<string, { distanceMeters: number; estimatedMinutes: number; error?: string }>>({});
  const [routingOrderId, setRoutingOrderId] = useState<string | null>(null);
  const [etaById, setEtaById] = useState<Record<string, string>>({});
  const [clarificationById, setClarificationById] = useState<Record<string, string>>({});
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [arifPayLinkById, setArifPayLinkById] = useState<Record<string, string>>({});
  const [chapaPayLinkById, setChapaPayLinkById] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<"orders" | "reservations" | "payments" | "availability" | "delivery">("orders");
  const audioRef = useRef<AudioContext | null>(null);

  const playAlert = useCallback(() => {
    try {
      const context = audioRef.current ?? new AudioContext(); audioRef.current = context;
      const oscillator = context.createOscillator(); const gain = context.createGain();
      oscillator.type = "sine"; oscillator.frequency.value = 880; gain.gain.value = 0.08;
      oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + 0.22);
    } catch { /* Audio is optional and requires a supported browser. */ }
  }, []);

  const loadOrders = useCallback(async (initial = false) => {
    try {
      const response = await fetch("/api/admin/orders", { credentials: "same-origin", cache: "no-store" });
      if (response.status === 401) { setAuthenticated(false); return; }
      const data = await response.json() as { orders?: StaffOrder[]; reservations?: StaffReservation[]; error?: string };
      if (!response.ok) throw new Error(data.error || "Order queue unavailable.");
      const next = data.orders || [];
      setReservations(data.reservations || []);
      const newIds = next.filter((order) => order.status === "received").map((order) => order.id);
      if (!initial && newIds.some((id) => !lastSeen.current.includes(id))) {
        if (soundEnabled) playAlert();
        if ("Notification" in window && Notification.permission === "granted") new Notification("New Cloud L order", { body: "Open the staff board to review the order." });
      }
      lastSeen.current = next.map((order) => order.id); setOrders(next); setError("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load orders."); }
  }, [playAlert, soundEnabled]);

  useEffect(() => {
    if (!authenticated) return;
    const startup = window.setTimeout(() => { void loadOrders(true); }, 0);
    const timer = window.setInterval(() => { void loadOrders(); }, 15_000);
    return () => { window.clearTimeout(startup); window.clearInterval(timer); };
  }, [authenticated, loadOrders]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/login", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "login", password }) });
      const data = await response.json() as { authenticated?: boolean; error?: string };
      if (!response.ok || !data.authenticated) throw new Error(data.error || "Login failed.");
      setPassword(""); setAuthenticated(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Login failed."); }
    finally { setBusy(false); }
  }

  function availableActions(order: StaffOrder) {
    const actions = nextActions[order.status] || [];
    if (order.status === "preparing") return actions.filter(([status]) => order.fulfillment === "delivery" ? status === "out_for_delivery" : status === "ready_for_pickup");
    return actions;
  }

  async function changeStatus(order: StaffOrder, status: string, message?: string) {
    if (status === "declined" && !window.confirm(`Decline ${order.public_reference}?`)) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}`, { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, message, deliveryFeeEtb: feeById[order.id] === undefined ? (order.delivery_fee_etb ?? undefined) : Number(feeById[order.id]), estimatedMinutes: etaById[order.id] ? Number(etaById[order.id]) : undefined }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "The order could not be updated.");
      if (status === "needs_clarification") setClarificationById((current) => ({ ...current, [order.id]: "" }));
      await loadOrders(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The order could not be updated."); }
    finally { setBusy(false); }
  }

  async function changeReservationStatus(reservation: StaffReservation, status: string) {
    if (["declined", "cancelled"].includes(status) && !window.confirm(`${status === "declined" ? "Decline" : "Cancel"} ${reservation.public_reference}?`)) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(reservation.id)}`, {
        method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entityType: "reservation", status }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Reservation could not be updated.");
      await loadOrders(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Reservation could not be updated.");
    } finally { setBusy(false); }
  }

  async function calculateDeliveryRoute(order: StaffOrder) {
    if (order.fulfillment !== "delivery" || order.delivery_latitude === null || order.delivery_longitude === null) return;
    setRoutingOrderId(order.id);
    setRouteById((current) => ({ ...current, [order.id]: { distanceMeters: 0, estimatedMinutes: 0 } }));
    try {
      const response = await fetch("/api/admin/delivery-route", {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ origin: [9.0323875, 38.774515625], destination: [Number(order.delivery_latitude), Number(order.delivery_longitude)] }),
      });
      const data = await response.json() as { distanceMeters?: number; estimatedMinutes?: number; error?: string; disclaimer?: string };
      if (!response.ok || !Number.isFinite(data.distanceMeters) || !Number.isFinite(data.estimatedMinutes)) {
        throw new Error(data.error || "Could not calculate this route.");
      }
      setRouteById((current) => ({ ...current, [order.id]: { distanceMeters: data.distanceMeters!, estimatedMinutes: data.estimatedMinutes! } }));
    } catch (cause) {
      setRouteById((current) => ({ ...current, [order.id]: { distanceMeters: 0, estimatedMinutes: 0, error: cause instanceof Error ? cause.message : "Routing is unavailable." } }));
    } finally { setRoutingOrderId(null); }
  }

  async function verifyPayment(order: StaffOrder) {
    const destination = order.payment_destination_snapshot;
    const destinationInfo = destination ? [destination.label, destination.bank_name, destination.recipient_name, destination.account_number && `Account ${destination.account_number}`, destination.phone_number, destination.merchant_id && `Merchant ID ${destination.merchant_id}`].filter(Boolean).join(" · ") : "the saved receiving destination";
    if (!window.confirm(`Have you checked this Cloud L receiving destination and matched the payment to ${order.public_reference}?\n\n${destinationInfo}\n\nOnly continue if funds are visible in the Cloud L account—not just on a customer screenshot.`)) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}`, { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "verify-payment", confirmed: true }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Payment could not be updated.");
      await loadOrders(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Payment could not be updated."); }
    finally { setBusy(false); }
  }

  async function createArifPayCheckout(order: StaffOrder) {
    if (!window.confirm(`Create or reuse the ArifPay checkout session for ${order.public_reference} at the confirmed total of ${money(Number(order.total_etb))} ETB?`)) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/arifpay-checkout", {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id }),
      });
      const data = await response.json() as { paymentUrl?: string; error?: string };
      if (!response.ok || !data.paymentUrl) throw new Error(data.error || "ArifPay checkout could not be created.");
      setArifPayLinkById((current) => ({ ...current, [order.id]: data.paymentUrl! }));
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(data.paymentUrl).catch(() => undefined);
      await loadOrders(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ArifPay checkout could not be created.");
    } finally { setBusy(false); }
  }


  async function createChapaCheckout(order: StaffOrder) {
    if (!window.confirm(`Create or reuse the Chapa checkout session for ${order.public_reference} at the confirmed total of ${money(Number(order.total_etb))} ETB?`)) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/chapa-checkout", {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id }),
      });
      const data = await response.json() as { paymentUrl?: string; error?: string };
      if (!response.ok || !data.paymentUrl) throw new Error(data.error || "Chapa checkout could not be created.");
      setChapaPayLinkById((current) => ({ ...current, [order.id]: data.paymentUrl! }));
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(data.paymentUrl).catch(() => undefined);
      await loadOrders(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Chapa checkout could not be created.");
    } finally { setBusy(false); }
  }

  async function reconcileChapa(order: StaffOrder) {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/chapa-reconcile", {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id }),
      });
      const data = await response.json() as { error?: string; verified?: boolean };
      if (!response.ok) throw new Error(data.error || "Chapa reconciliation failed.");
      if (!data.verified) setError("Chapa has not returned enough matching evidence to confirm this payment. The order remains unpaid.");
      await loadOrders(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Chapa reconciliation failed.");
    } finally { setBusy(false); }
  }

  async function reconcileArifPay(order: StaffOrder) {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/arifpay-reconcile", {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id }),
      });
      const data = await response.json() as { error?: string; verified?: boolean };
      if (!response.ok) throw new Error(data.error || "ArifPay reconciliation failed.");
      if (!data.verified) setError("ArifPay has not returned enough matching evidence to confirm this payment. The order remains unpaid.");
      await loadOrders(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ArifPay reconciliation failed.");
    } finally { setBusy(false); }
  }

  async function logout() {
    await fetch("/api/admin/login", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) });
    setAuthenticated(false); setOrders([]);
  }

  if (!authenticated) return <main className="staff-page"><a className="staff-brand" href="/">← Cloud L</a><section className="staff-login"><p className="checkout-form__top">PRIVATE OPERATIONS</p><h1>Staff <em>orders.</em></h1><p>Sign in to review customer requests and update order status.</p><form onSubmit={login}><label className="checkout-label">Staff password<span className="staff-password"><input type={passwordVisible ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.currentTarget.value)} /><button type="button" onClick={() => setPasswordVisible(!passwordVisible)}>{passwordVisible ? "Hide" : "Show"}</button></span></label><button className="staff-button" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>{error && <p className="checkout-error" role="alert">{error}</p>}</form></section></main>;

  return <main className="staff-page"><header className="staff-topbar"><a className="staff-brand" href="/">← Cloud L</a><div><span>PRIVATE STAFF BOARD</span><button type="button" onClick={() => void logout()}>Sign out</button></div></header><section className="staff-board"><div className="staff-heading"><div><p className="tracking-eyebrow">KEBENA · ADDIS ABABA</p><h1>Order <em>board.</em></h1><p>Refreshes every 15 seconds while open. New requests stay at the top.</p></div><div className="staff-controls"><button type="button" className={tab === "orders" ? "is-active" : ""} onClick={() => setTab("orders")}>Orders</button><button type="button" className={tab === "reservations" ? "is-active" : ""} onClick={() => setTab("reservations")}>Reservations {reservations.length ? `(${reservations.length})` : ""}</button><button type="button" className={tab === "payments" ? "is-active" : ""} onClick={() => setTab("payments")}>Payment settings</button><button type="button" className={tab === "availability" ? "is-active" : ""} onClick={() => setTab("availability")}>Availability</button><button type="button" className={tab === "delivery" ? "is-active" : ""} onClick={() => setTab("delivery")}>Delivery intelligence</button><button type="button" onClick={() => void loadOrders(true)}>Refresh</button><button type="button" onClick={() => { setSoundEnabled(true); playAlert(); }}>Enable sound</button><button type="button" onClick={() => { if ("Notification" in window) void Notification.requestPermission(); }}>Allow alerts</button></div></div>{error && <p className="checkout-error" role="alert">{error}</p>}{tab === "payments" ? <StaffPaymentSettings /> : tab === "availability" ? <StaffMenuAvailability /> : tab === "delivery" ? <StaffDeliveryIntelligence /> : tab === "reservations" ? <div className="staff-order-list">{reservations.length === 0 ? <div className="staff-empty">No table requests to show.</div> : reservations.map((reservation) => <article className="staff-order" key={reservation.id}>
    <header><div><small>{reservation.public_reference} · Requested {new Date(reservation.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</small><h2>{reservation.customer_name}</h2></div><span className={`staff-status status-${reservation.status}`}>{reservation.status}</span></header>
    <div className="staff-order__body"><section><h3>Requested table</h3><p><strong>{reservation.party_size} guests</strong></p><p>{new Date(reservation.requested_for).toLocaleString("en-GB", { dateStyle: "full", timeStyle: "short" })}</p>{reservation.table_label && <p>Table: {reservation.table_label}</p>}{reservation.notes && <p>Customer notes: {reservation.notes}</p>}</section>
      <section><h3>Customer</h3><a href={`tel:${reservation.customer_phone}`}>{reservation.customer_phone}</a>{reservation.wants_sms_updates && <small className="staff-optin">Opted in to reservation SMS updates</small>}{reservation.staff_notes && <p>Staff notes: {reservation.staff_notes}</p>}</section></div>
    <footer className="staff-order__actions">{reservation.status === "requested" && <><button type="button" disabled={busy} onClick={() => void changeReservationStatus(reservation, "confirmed")}>Confirm table</button><button type="button" disabled={busy} onClick={() => void changeReservationStatus(reservation, "declined")}>Decline request</button></>}{reservation.status === "confirmed" && <><button type="button" disabled={busy} onClick={() => void changeReservationStatus(reservation, "completed")}>Mark completed</button><button type="button" disabled={busy} onClick={() => void changeReservationStatus(reservation, "cancelled")}>Cancel reservation</button></>}{["declined", "cancelled", "completed"].includes(reservation.status) && <small>Closed request</small>}</footer>
  </article>)}</div> : <>{orders.length === 0 ? <div className="staff-empty">No orders to show yet. New customer requests will appear here.</div> : <div className="staff-order-list">{orders.map((order) => <article className={`staff-order ${order.status === "received" ? "is-new" : ""}`} key={order.id}>
    <header><div><small>{order.public_reference} · {new Date(order.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</small><h2>{order.customer_name}</h2></div><span className={`staff-status status-${order.status}`}>{statusName[order.status] || order.status}</span></header>
    <div className="staff-order__body"><section><h3>Order details</h3><ul>{order.items.map((item, index) => <li key={`${item.name}-${index}`}>{item.quantity} × {item.name}{item.size ? ` · ${item.size}` : ""}<strong>{money(item.lineTotalEtb)} ETB</strong></li>)}</ul><p>Menu subtotal <strong>{money(order.subtotal_etb)} ETB</strong></p>{order.delivery_fee_etb !== null && <p>Delivery <strong>{money(order.delivery_fee_etb)} ETB</strong></p>}{order.total_etb !== null && <p>Confirmed total <strong>{money(order.total_etb)} ETB</strong></p>}</section>
      <section><h3>Customer & fulfillment</h3><a href={`tel:${order.customer_phone}`}>{order.customer_phone}</a><p>{order.fulfillment === "delivery" ? "Delivery" : order.fulfillment === "pickup" ? "Pickup" : "Dine in"}</p>{order.delivery_address && <p>{order.delivery_address}{order.delivery_landmark ? ` · ${order.delivery_landmark}` : ""}</p>}{order.delivery_notes && <p>Delivery notes: {order.delivery_notes}</p>}{order.delivery_zone_name && <p>Delivery territory: <strong>{order.delivery_zone_name}</strong></p>}{order.delivery_latitude !== null && order.delivery_longitude !== null && <><p><a href={`https://www.google.com/maps?q=${Number(order.delivery_latitude)},${Number(order.delivery_longitude)}`} target="_blank" rel="noreferrer">Open customer delivery pin in Maps ↗</a></p><div className="staff-route-estimate"><button type="button" disabled={routingOrderId !== null} onClick={() => void calculateDeliveryRoute(order)}>{routingOrderId === order.id ? "Calculating route…" : routeById[order.id] && !routeById[order.id].error ? "Recalculate route" : "Calculate road route from Cloud L"}</button>{routeById[order.id] && routingOrderId !== order.id && (routeById[order.id].error ? <small role="alert">{routeById[order.id].error}</small> : <p><strong>{(routeById[order.id].distanceMeters / 1000).toFixed(1)} km</strong> · <strong>{routeById[order.id].estimatedMinutes} min</strong> baseline driving estimate<br/><small>Car-profile estimate; no live traffic or motorcycle adjustment. Not a delivery promise.</small></p>)}</div></>}{order.special_instructions && <p>Kitchen: {order.special_instructions}</p>}{order.fulfillment === "dine_in" && typeof order.guest_count === "number" && <p>Guests: {order.guest_count}</p>}{order.table_number && <p>Table: {order.table_number}</p>}</section></div>
    {order.clarification_message && <p className="staff-clarification-note"><strong>Latest clarification request:</strong> {order.clarification_message}</p>}
    {order.feedback && <p className="staff-clarification-note"><strong>Customer feedback · {order.feedback.rating}/5:</strong> {order.feedback.comment || "No written comment."}</p>}
    <footer className="staff-order__actions">{order.status === "received" && <details className="staff-clarification"><summary>Request clarification</summary><label>Message for the customer<textarea aria-label="Customer-facing clarification message" rows={3} maxLength={500} value={clarificationById[order.id] ?? ""} onChange={(event) => setClarificationById({ ...clarificationById, [order.id]: event.currentTarget.value })} placeholder="Tell the customer exactly what detail is needed." /></label><p>Updates the private tracking page only; no message is sent automatically. Contact the customer separately, or use the opted-in WhatsApp link below.</p><button type="button" disabled={busy || (clarificationById[order.id] ?? "").trim().length < 5} onClick={() => void changeStatus(order, "needs_clarification", (clarificationById[order.id] ?? "").trim())}>Mark as needs clarification</button></details>}{["received", "needs_clarification"].includes(order.status) && order.fulfillment === "delivery" && !order.delivery_zone_id && <label>Delivery fee (ETB)<input inputMode="numeric" type="number" min="0" max="10000" value={feeById[order.id] ?? ""} onChange={(event) => setFeeById({ ...feeById, [order.id]: event.currentTarget.value })} placeholder="Set before confirming" /></label>}{["received", "needs_clarification"].includes(order.status) && <label>Ready in (minutes)<input inputMode="numeric" type="number" min="1" max="240" value={etaById[order.id] ?? ""} onChange={(event) => setEtaById({ ...etaById, [order.id]: event.currentTarget.value })} placeholder="Optional estimate" /></label>}
      {order.payment_method === "arifpay_checkout" && order.payment_status !== "paid" && order.arifpay_attempt_status && <button type="button" disabled={busy} onClick={() => void reconcileArifPay(order)}>Reconcile ArifPay status</button>}
      {order.payment_method === "arifpay_checkout" && order.status === "confirmed" && order.payment_status !== "paid" && <div className="staff-destination"><button type="button" disabled={busy} onClick={() => void createArifPayCheckout(order)}>Create / reuse ArifPay checkout</button>{arifPayLinkById[order.id] && <a href={arifPayLinkById[order.id]} target="_blank" rel="noreferrer">Open checkout ↗</a>}<small>Checkout link is also shown on the customer's private tracking page. Payment is confirmed only by server-side provider verification.</small></div>}
      {order.payment_method === "chapa_checkout" && order.payment_status !== "paid" && order.chapa_attempt_status && <button type="button" disabled={busy} onClick={() => void reconcileChapa(order)}>Reconcile Chapa status</button>}
      {order.payment_method === "chapa_checkout" && order.status === "confirmed" && order.payment_status !== "paid" && <div className="staff-destination"><button type="button" disabled={busy} onClick={() => void createChapaCheckout(order)}>Create / reuse Chapa checkout</button>{chapaPayLinkById[order.id] && <a href={chapaPayLinkById[order.id]} target="_blank" rel="noreferrer">Open checkout ↗</a>}<small>Checkout link is also shown on the customer's private tracking page. Payment is confirmed only by server-side Chapa verification.</small></div>}
      <span className="staff-payment">{order.payment_destination_snapshot?.label || (order.payment_method === "cash" ? "Cash" : order.payment_method === "chapa_checkout" ? "Chapa" : order.payment_method === "arifpay_checkout" ? "ArifPay" : "Manual transfer")} · {order.payment_status}{order.payment_status === "submitted" ? ` · Reference: ${order.customer_payment_reference || "submitted"}` : ""}</span>
      {order.payment_destination_snapshot && order.payment_destination_snapshot.payment_type === "manual_transfer" && <div className="staff-destination">{[order.payment_destination_snapshot.bank_name, order.payment_destination_snapshot.recipient_name, order.payment_destination_snapshot.account_number && `Account ${order.payment_destination_snapshot.account_number}`, order.payment_destination_snapshot.phone_number, order.payment_destination_snapshot.merchant_id && `Merchant ID ${order.payment_destination_snapshot.merchant_id}`].filter(Boolean).map((x, i) => <span key={i}>{x}</span>)}</div>}
      {availableActions(order).filter(([status]) => !(status === "preparing" && order.payment_method !== "cash" && order.payment_status !== "paid")).map(([status, label]) => <button key={status} type="button" disabled={busy} onClick={() => void changeStatus(order, status)}>{label}</button>)}
      {order.status === "confirmed" && order.payment_method !== "cash" && order.payment_status !== "paid" && <small className="staff-payment-hold">Start preparing is unavailable until staff verifies the transfer and the order shows paid.</small>}
      {order.payment_destination_snapshot?.payment_type === "manual_transfer" && order.payment_status === "submitted" && <button type="button" disabled={busy} onClick={() => void verifyPayment(order)}>Verify transfer & mark paid</button>}
      {order.wants_whatsapp_updates && !["declined", "cancelled"].includes(order.status) && <a className="staff-whatsapp" href={`https://wa.me/${order.customer_phone.replace(/\D/g, "")}?text=${encodeURIComponent(whatsappText(order))}`} target="_blank" rel="noreferrer">Review WhatsApp update ↗</a>}{order.wants_whatsapp_updates && <small className="staff-optin">Customer opted in to manual WhatsApp status updates</small>}{order.wants_sms_updates && <small className="staff-optin">Customer opted in to transactional SMS updates</small>}{order.wants_sms_marketing && <small className="staff-optin">Customer separately opted in to SMS offers and loyalty messages</small>}</footer>
  </article>)}</div>}</>}</section></main>;
}
