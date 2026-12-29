import { useEffect, useRef, useState, type FormEvent } from "react";
import ArifPayStatus from "./ArifPayStatus";
import type { CartLine } from "./orderTypes";
import DeliveryLocationPicker from "./DeliveryLocationPicker";

type Props = { items: CartLine[]; subtotal: number; onPlaced: (trackingUrl: string, reference: string) => void; onSubmittingChange?: (submitting: boolean) => void; idempotencyState: CheckoutIdempotencyState | null; onIdempotencyStateChange: (state: CheckoutIdempotencyState) => void };
export type CheckoutIdempotencyState = { fingerprint: string; token: string };
type Fulfillment = "pickup" | "delivery" | "dine_in";
type PaymentOption = { id: string; label: string; payment_type: "cash" | "manual_transfer" | "online_payment" };
const money = (value: number) => value.toLocaleString("en-US");

export default function CheckoutForm({ items, subtotal, onPlaced, onSubmittingChange, idempotencyState, onIdempotencyStateChange }: Props) {
  const [stage, setStage] = useState<"review" | "details" | "sending" | "error">("review");
  const submittingRef = useRef(false);
  const [error, setError] = useState("");
  const [fulfillment, setFulfillment] = useState<Fulfillment>("pickup");
  const [methods, setMethods] = useState<PaymentOption[]>([]);
  const [methodsLoaded, setMethodsLoaded] = useState(false);
  const [methodsError, setMethodsError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryLandmark, setDeliveryLandmark] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [deliveryCoordinates, setDeliveryCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [guestCount, setGuestCount] = useState("");
  const [tableNumber, setTableNumber] = useState("");
  const [wantsWhatsAppUpdates, setWantsWhatsAppUpdates] = useState(false);
  const [wantsSmsUpdates, setWantsSmsUpdates] = useState(false);
  const [wantsSmsMarketing, setWantsSmsMarketing] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/payment-methods", { cache: "no-store" }).then(async (response) => {
      const data = await response.json() as { methods?: PaymentOption[]; error?: string };
      if (!response.ok || !Array.isArray(data.methods)) throw new Error(data.error || "Payment options are unavailable.");
      const options = data.methods.filter((method) => method && typeof method.id === "string" && typeof method.label === "string" && (method.payment_type === "cash" || method.payment_type === "manual_transfer" || method.payment_type === "online_payment"));
      if (active) { setMethods(options); setPaymentMethod(options.find((m) => m.payment_type === "cash")?.id || options[0]?.id || ""); setMethodsLoaded(true); }
    }).catch((cause: unknown) => { if (active) { setMethodsError(cause instanceof Error ? cause.message : "Payment options are unavailable."); setMethodsLoaded(true); } });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    if (!methodsLoaded || methods.length === 0 || !methods.some((method) => method.id === paymentMethod)) { setError("Payment options are not ready. Please refresh before placing your request."); return; }
    submittingRef.current = true;
    onSubmittingChange?.(true);
    setError(""); setStage("sending");
    try {
      const payload = { action: "create", customerName, customerPhone, fulfillment, paymentMethod, deliveryAddress, deliveryLandmark, deliveryNotes, deliveryLatitude: deliveryCoordinates?.latitude ?? null, deliveryLongitude: deliveryCoordinates?.longitude ?? null, specialInstructions, guestCount: fulfillment === "dine_in" && guestCount ? Number(guestCount) : null, tableNumber, wantsWhatsAppUpdates, wantsSmsUpdates, wantsSmsMarketing, items: items.map(({ id, quantity }) => ({ id, quantity })) };
      const fingerprint = JSON.stringify(payload);
      let requestKey = idempotencyState;
      if (!requestKey || requestKey.fingerprint !== fingerprint) {
        const bytes = crypto.getRandomValues(new Uint8Array(32));
        const binary = Array.from(bytes, (value) => String.fromCharCode(value)).join("");
        const token = btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
        requestKey = { fingerprint, token };
        onIdempotencyStateChange(requestKey);
      }
      const response = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, trackingToken: requestKey.token }) });
      const data = await response.json() as { error?: string; trackingUrl?: string; reference?: string };
      if (!response.ok || !data.trackingUrl || !data.reference) throw new Error(data.error || "The order could not be submitted.");
      onPlaced(data.trackingUrl, data.reference);
    } catch (cause) { submittingRef.current = false; setError(cause instanceof Error ? cause.message : "Connection problem. Your cart is still here—please try again or use WhatsApp."); setStage("error"); }
    finally { onSubmittingChange?.(false); }
  }

  const currentStep = stage === "review" ? 1 : stage === "sending" ? 3 : 2;
  const requestSteps = <ol className="checkout-progress" aria-label="Order request steps">
    {([[1, "Your order"], [2, "Request details"], [3, "Staff review"]] as const).map(([step, label]) => <li key={step} className={currentStep >= step ? "is-current" : ""} aria-current={currentStep === step ? "step" : undefined}>
      <span aria-hidden="true">{step}</span><strong>{label}</strong>
    </li>)}
  </ol>;

  if (stage === "review") return <div className="checkout-intro">{requestSteps}<p className="checkout-note">Place a request online. Cloud L will confirm availability and any delivery charge before preparing your order.</p><button className="order-cart__whatsapp checkout-primary" type="button" onClick={() => setStage("details")}>Continue to checkout <span aria-hidden="true">→</span></button><p className="checkout-secondary">No account needed. Your order is not confirmed until our team reviews it.</p></div>;

  return <form {...({ toolname: "cloudl-prepare-order", tooldescription: "Help the customer prepare a Cloud L order for review. Do not place the order or authorize payment. The customer must review and submit the final order." } as any)} className="checkout-form" onSubmit={submit}>
    {requestSteps}
    <div className="checkout-form__top"><button type="button" className="checkout-back" onClick={() => setStage("review")}>← Back to your order</button><p>GUEST CHECKOUT</p></div>
    <label className="checkout-label">Your name<input autoComplete="name" required minLength={2} maxLength={120} value={customerName} onChange={(e) => setCustomerName(e.currentTarget.value)} placeholder="Name for the order" /></label>
    <label className="checkout-label">Mobile number<input autoComplete="tel" type="tel" required value={customerPhone} onChange={(e) => setCustomerPhone(e.currentTarget.value)} placeholder="+251 9… or 09…" /><small>We’ll use this only if staff needs to clarify your order.</small></label>
    <fieldset className="checkout-choice"><legend>How would you like your order?</legend><div>{([ ["pickup", "Pickup", "Collect at Cloud L"], ["delivery", "Delivery", "We’ll confirm coverage and fee"], ["dine_in", "Dine in", "For a table at the restaurant"] ] as const).map(([value, title, detail]) => <label key={value} className={fulfillment === value ? "is-selected" : ""}><input type="radio" name="fulfillment" value={value} checked={fulfillment === value} onChange={() => setFulfillment(value)} /><span><strong>{title}</strong><small>{detail}</small></span></label>)}</div></fieldset>
    {fulfillment === "delivery" && <div className="checkout-address"><label className="checkout-label">Delivery address<input autoComplete="street-address" required minLength={5} maxLength={400} value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.currentTarget.value)} placeholder="Area, street, building or house number" /></label><label className="checkout-label">Landmark (helpful)<input maxLength={200} value={deliveryLandmark} onChange={(e) => setDeliveryLandmark(e.currentTarget.value)} placeholder="Nearby place or building" /></label><DeliveryLocationPicker value={deliveryCoordinates} onChange={setDeliveryCoordinates} /><label className="checkout-label">Delivery notes<textarea maxLength={500} rows={2} value={deliveryNotes} onChange={(e) => setDeliveryNotes(e.currentTarget.value)} placeholder="Gate, floor, or directions for the courier" /></label><p className="checkout-note">Staff will confirm whether delivery is available and tell you the delivery fee before asking you to pay.</p></div>}
    {fulfillment === "dine_in" && <div className="checkout-inline">
      <div className="checkout-label">
        <label htmlFor="guest-count">Number of guests (optional) / <span lang="am">የእንግዶች ብዛት (አማራጭ)</span></label>
        <input id="guest-count" aria-describedby="guest-count-help" inputMode="numeric" type="number" min={1} max={40} step={1} value={guestCount} onChange={(e) => setGuestCount(e.currentTarget.value)} placeholder="e.g., 2" />
        <small id="guest-count-help">Dine-in only · 1–40 / በመመገቢያ ቦታ ብቻ</small>
      </div>
      <label className="checkout-label">Table (optional)<input maxLength={40} value={tableNumber} onChange={(e) => setTableNumber(e.currentTarget.value)} placeholder="If already seated" /></label>
    </div>}
    <div className="checkout-label">
      <label htmlFor="special-instructions">Special instructions (optional) / <span lang="am">ልዩ መመሪያ (አማራጭ)</span></label>
      <textarea id="special-instructions" aria-describedby="special-instructions-help" maxLength={500} rows={2} value={specialInstructions} onChange={(e) => setSpecialInstructions(e.currentTarget.value)} placeholder="e.g., no onion" />
      <small id="special-instructions-help">Up to 500 characters. Visible to Cloud L staff in the order board; for allergies, please speak directly with staff.</small>
    </div>
    <fieldset className="checkout-choice checkout-payment"><legend>Payment preference</legend>{!methodsLoaded ? <p className="checkout-note">Loading available payment options…</p> : methodsError ? <p className="checkout-error" role="alert">{methodsError} Please try again later.</p> : methods.length === 0 ? <p className="checkout-note">No payment options are currently available. Please contact Cloud L to place your request.</p> : <div>{methods.map((method) => <label key={method.id} className={paymentMethod === method.id ? "is-selected" : ""}><input type="radio" name="payment" value={method.id} checked={paymentMethod === method.id} onChange={() => setPaymentMethod(method.id)} /><span><strong>{method.label}</strong><small>{method.payment_type === "cash" ? (fulfillment === "delivery" ? "Pay on delivery" : fulfillment === "pickup" ? "Pay on pickup" : "Pay at the restaurant") : method.payment_type === "online_payment" ? "Secure ArifPay checkout after Cloud L confirms your order and total." : "Manual transfer details are shared after Cloud L confirms your order and total."}</small></span></label>)}</div>}</fieldset>
    {!methods.some((method) => method.payment_type === "online_payment") && <ArifPayStatus variant="checkout" />}
    {methods.find((method) => method.id === paymentMethod)?.payment_type === "manual_transfer" && <p className="checkout-note checkout-payment-note">This is a manual transfer, not an online payment. Wait for Cloud L staff to confirm your order and exact total; instructions will appear on your private tracking page after confirmation.</p>}{methods.find((method) => method.id === paymentMethod)?.payment_type === "online_payment" && <p className="checkout-note checkout-payment-note">No payment is taken now. Cloud L will confirm availability and the final amount first, then your private tracking page will provide the secure ArifPay payment link.</p>}
    <label className="checkout-optin"><input type="checkbox" checked={wantsWhatsAppUpdates} onChange={(e) => setWantsWhatsAppUpdates(e.currentTarget.checked)} /><span>I’d like order-status updates by WhatsApp. Cloud L staff will review and send updates manually.</span></label>
    <label className="checkout-optin"><input type="checkbox" checked={wantsSmsUpdates} onChange={(e) => setWantsSmsUpdates(e.currentTarget.checked)} /><span>I agree to receive SMS messages from Cloud L about this order, including confirmation and status updates. Standard SMS charges may apply.</span></label>
    <label className="checkout-optin"><input type="checkbox" checked={wantsSmsMarketing} onChange={(e) => setWantsSmsMarketing(e.currentTarget.checked)} /><span>Separately, I agree to receive occasional Cloud L offers, discounts and loyalty messages by SMS. I can opt out at any time. Standard SMS charges may apply.</span></label>
    {error && <p className="checkout-error" role="alert">{error}</p>}
    <div className="checkout-submit-row"><span>Menu subtotal<br /><strong>{money(subtotal)} ETB</strong></span><button className="order-cart__whatsapp checkout-primary" type="submit" disabled={stage === "sending" || !methodsLoaded || methods.length === 0 || !paymentMethod}>{stage === "sending" ? "Sending securely…" : "Place order request"} <span aria-hidden="true">→</span></button></div>
    <p className="checkout-privacy">Your request is saved securely so Cloud L can confirm it. Never transfer money before staff confirms the final amount.</p>
  </form>;
}
