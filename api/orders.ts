import { createHash, randomBytes } from "node:crypto";
import { isValidTrackingToken, orderRequestFingerprint } from "../lib/server/order-idempotency.mjs";
import { MENU_AVAILABILITY_LOCK_SQL, pool } from "./_server.js";
import { MENU_CATALOGUE } from "../lib/catalogue.mjs";
import { normalizeGuestCount } from "../lib/server/guest-count.mjs";
import { parseDeliveryCoordinates } from "../lib/server/delivery-coordinates.mjs";
import { findMatchingZones } from "../lib/server/delivery-geometry.mjs";
import { enqueueNotification, enqueueSms } from "../lib/server/notifications.mjs";
import { dispatchSmsOutbox } from "../lib/server/dispatch-sms.mjs";
import { validateReservationRequest } from "../lib/server/reservation-validation.mjs";

type Req = { method?: string; headers: Record<string, string | string[] | undefined>; body?: unknown; socket?: { remoteAddress?: string } };
type Res = { status: (code: number) => Res; setHeader: (name: string, value: string | number) => void; json: (data: unknown) => void; end: () => void };
type CatalogEntry = { id: string; name: string; nameAmharic: string; price: number; size?: string };
type HistoricalOrderItem = { menuItemId?: string | null; name: string; nameAmharic: string; size: string | null; quantity: number; unitPriceEtb: number; lineTotalEtb: number };
const catalog = new Map((MENU_CATALOGUE as CatalogEntry[]).map((item) => [item.id, item]));
const rate = new Map<string, { count: number; until: number }>();
const MAX_PUBLIC_REQUEST_BYTES = 16 * 1024;

function reply(res: Res, status: number, data: unknown) { res.status(status).json(data); }
function originAllowed(req: Req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  return ["https://www.cloudlrestaurant.com", "https://cloudlrestaurant.com"].includes(Array.isArray(origin) ? origin[0] : origin);
}
function tokenHash(token: string) { return createHash("sha256").update(token).digest("hex"); }
function makeReference() {
  const date = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Addis_Ababa", year: "2-digit", month: "2-digit", day: "2-digit" }).format(new Date()).split("/").reverse().join("");
  const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  let n = BigInt(`0x${randomBytes(5).toString("hex")}`);
  let suffix = "";
  for (let i = 0; i < 8; i++) { suffix = alphabet[Number(n & 31n)] + suffix; n >>= 5n; }
  return `CL-${date}-${suffix}`;
}
function normalizePhone(value: unknown) {
  if (typeof value !== "string") return "";
  let phone = value.replace(/[\s().-]/g, "");
  if (/^09\d{8}$/.test(phone)) phone = `+251${phone.slice(1)}`;
  if (/^9\d{8}$/.test(phone)) phone = `+251${phone}`;
  if (/^2519\d{8}$/.test(phone)) phone = `+${phone}`;
  return /^\+2519\d{8}$/.test(phone) ? phone : "";
}
function validString(value: unknown, max: number) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function rateLimited(req: Req) {
  const ip = req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() || req.socket?.remoteAddress || "unknown";
  const now = Date.now(); const slot = rate.get(ip);
  if (!slot || now >= slot.until) { rate.set(ip, { count: 1, until: now + 60_000 }); return false; }
  slot.count += 1; return slot.count > 8;
}

function customerEditingEnabled(req: Req) {
  if (process.env.CLOUDL_CUSTOMER_ORDER_EDITING !== "true") return false;
  const hostHeader = req.headers.host;
  const hostValue = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  const hostname = (hostValue || "").split(",")[0].trim().toLowerCase().replace(/:\d+$/, "");
  return hostname === "www.cloudlrestaurant.com" || hostname === "cloudlrestaurant.com";
}

export default async function handler(req: Req, res: Res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  const declaredLength = req.headers["content-length"];
  const declaredLengthValue = Array.isArray(declaredLength) ? declaredLength[0] : declaredLength;
  if (declaredLengthValue && /^\d+$/.test(declaredLengthValue) && Number(declaredLengthValue) > MAX_PUBLIC_REQUEST_BYTES) {
    return reply(res, 413, { error: "Request is too large." });
  }
  if (!originAllowed(req)) return reply(res, 403, { error: "This request is not allowed from this website." });
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return reply(res, 405, { error: "Use POST." }); }
  if (!process.env.DATABASE_URL) return reply(res, 503, { error: "Online ordering is temporarily unavailable. Please use WhatsApp to request your order." });
  const rawBody = req.body;
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return reply(res, 400, { error: "Invalid request body." });
  }
  let serializedBody: string;
  try {
    serializedBody = JSON.stringify(rawBody);
  } catch {
    return reply(res, 400, { error: "Invalid request body." });
  }
  if (Buffer.byteLength(serializedBody, "utf8") > MAX_PUBLIC_REQUEST_BYTES) {
    return reply(res, 413, { error: "Request is too large." });
  }
  const body = rawBody as Record<string, unknown>;
  const action = body.action;

  if (action === "create") {
    if (rateLimited(req)) return reply(res, 429, { error: "Please wait a moment before trying again." });
    const name = validString(body.customerName, 120);
    const phone = normalizePhone(body.customerPhone);
    const fulfillment = body.fulfillment;
    const paymentMethod = body.paymentMethod;
    const rows = Array.isArray(body.items) ? body.items : [];
    const address = validString(body.deliveryAddress, 400);
    const coordinates = parseDeliveryCoordinates(body.deliveryLatitude, body.deliveryLongitude, fulfillment);
    if (!coordinates.valid) return reply(res, 400, { error: "The selected delivery pin is invalid. Choose a new point or continue with your written address." });
    const deliveryLatitude = coordinates.latitude;
    const deliveryLongitude = coordinates.longitude;
    if (name.length < 2 || !phone) return reply(res, 400, { error: "Enter your name and an Ethiopian mobile number, such as +251 9…" });
    if (!["pickup", "delivery", "dine_in"].includes(String(fulfillment))) return reply(res, 400, { error: "Choose pickup, delivery, or dine-in." });
    const guestCountResult = normalizeGuestCount(fulfillment, body.guestCount);
    if ("error" in guestCountResult) return reply(res, 400, { error: guestCountResult.error });
    const guestCount = guestCountResult.guestCount;
    if (typeof paymentMethod !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(paymentMethod)) return reply(res, 400, { error: "Choose one of the available payment methods." });
    if (fulfillment === "delivery" && address.length < 5) return reply(res, 400, { error: "Add the delivery address so staff can confirm coverage and fee." });
    if (rows.length < 1 || rows.length > 30) return reply(res, 400, { error: "Your order must contain 1–30 menu lines." });
    const items: (CatalogEntry & { quantity: number })[] = [];
    for (const row of rows) {
      if (!row || typeof row !== "object") return reply(res, 400, { error: "One of the selected menu items is invalid." });
      const selection = row as Record<string, unknown>;
      const entry = catalog.get(String(selection.id || ""));
      const quantity = Number(selection.quantity);
      if (!entry || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) return reply(res, 400, { error: "A menu item or quantity is no longer available. Refresh the page and try again." });
      items.push({ ...entry, quantity });
    }
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    if (!Number.isSafeInteger(subtotal) || subtotal <= 0) return reply(res, 400, { error: "The order total is invalid." });
    const trackingToken = body.trackingToken;
    if (!isValidTrackingToken(trackingToken)) return reply(res, 400, { error: "This checkout session has expired. Refresh your order and try again." });
    const fingerprint = orderRequestFingerprint({ customerName: name, customerPhone: phone, fulfillment, paymentMethod, deliveryAddress: fulfillment === "delivery" ? address : null, deliveryLandmark: validString(body.deliveryLandmark, 200) || null, deliveryNotes: validString(body.deliveryNotes, 500) || null, deliveryLatitude: fulfillment === "delivery" ? deliveryLatitude : null, deliveryLongitude: fulfillment === "delivery" ? deliveryLongitude : null, specialInstructions: validString(body.specialInstructions, 500) || null, guestCount, tableNumber: validString(body.tableNumber, 40) || null, wantsWhatsAppUpdates: body.wantsWhatsAppUpdates === true, wantsSmsUpdates: body.wantsSmsUpdates === true, wantsSmsMarketing: body.wantsSmsMarketing === true, items: items.map(({ id, quantity }) => ({ id, quantity })) });
    const trackingTokenDigest = tokenHash(trackingToken);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [trackingTokenDigest]);
      const previousOrder = await client.query("SELECT public_reference, status, subtotal_etb, idempotency_fingerprint FROM public.orders WHERE tracking_token_hash=$1 FOR UPDATE", [trackingTokenDigest]);
      if (previousOrder.rowCount) {
        const previous = previousOrder.rows[0];
        if (previous.idempotency_fingerprint !== fingerprint) {
          await client.query("ROLLBACK");
          return reply(res, 409, { code: "idempotency_key_reused", error: "This checkout key was already used for a different order. Refresh your order and submit again." });
        }
        await client.query("COMMIT");
        return reply(res, 200, { reference: previous.public_reference, trackingUrl: "https://www.cloudlrestaurant.com/#track/" + trackingToken, status: previous.status, subtotalEtb: Number(previous.subtotal_etb), currency: "ETB" });
      }
      const selectedItemIds = [...new Set(items.map((item) => item.id))].sort();
      for (const itemId of selectedItemIds) {
        await client.query(MENU_AVAILABILITY_LOCK_SQL, [itemId]);
      }
      const availabilityResult = await client.query(
        "SELECT menu_item_id FROM public.menu_availability WHERE menu_item_id = ANY($1::text[]) AND is_sold_out=true FOR SHARE",
        [selectedItemIds],
      );
      if (availabilityResult.rowCount) {
        const soldOutNames = availabilityResult.rows
          .map((row) => catalog.get(row.menu_item_id as string)?.name)
          .filter((name): name is string => typeof name === "string");
        await client.query("ROLLBACK");
        return reply(res, 409, { error: `Some selected items just sold out${soldOutNames.length ? `: ${soldOutNames.join(", ")}` : ""}. Remove them from your cart and try again.` });
      }
      let deliveryZoneId: string | null = null;
      if (fulfillment === "delivery" && deliveryLatitude !== null && deliveryLongitude !== null) {
        const configuredZones = await client.query("SELECT id,name,polygon,is_active FROM public.delivery_zones WHERE is_active=true");
        if (configuredZones.rowCount) {
          const matches = findMatchingZones(deliveryLatitude, deliveryLongitude, configuredZones.rows);
          if (matches.length > 1) { await client.query("ROLLBACK"); return reply(res, 409, { error: "This location falls inside overlapping delivery territories. Please contact Cloud L so staff can confirm the correct delivery fee." }); }
          if (!matches.length) { await client.query("ROLLBACK"); return reply(res, 422, { error: "That pinned location is outside Cloud L's current delivery areas. Choose another location or contact the restaurant to check manually." }); }
          deliveryZoneId = matches[0].id as string;
        }
      }
      const methodResult = await client.query(`SELECT p.id,p.label,p.payment_type,p.bank_name,p.recipient_name,p.phone_number,p.account_number,p.merchant_id,p.instructions,p.qr_asset_id FROM public.payment_methods p WHERE p.id=$1 AND p.is_enabled=true FOR SHARE`, [paymentMethod]);
      if (!methodResult.rowCount) { await client.query("ROLLBACK"); return reply(res, 400, { error: "That payment method is unavailable. Refresh the page and choose another method." }); }
      const method = methodResult.rows[0];
      const paymentSnapshot = { id: method.id, label: method.label, payment_type: method.payment_type, bank_name: method.bank_name, recipient_name: method.recipient_name, phone_number: method.phone_number, account_number: method.account_number, merchant_id: method.merchant_id, instructions: method.instructions, qr_asset_id: method.qr_asset_id };
      let reference = "";
      for (let attempt = 0; attempt < 3; attempt++) {
        const candidate = makeReference();
        const result = await client.query("SELECT 1 FROM public.orders WHERE public_reference=$1", [candidate]);
        if (result.rowCount === 0) { reference = candidate; break; }
      }
      if (!reference) throw new Error("Unable to allocate order reference");
      const inserted = await client.query(
        `INSERT INTO public.orders (public_reference, tracking_token_hash, idempotency_fingerprint, payment_method, payment_destination_snapshot, payment_status, fulfillment, customer_name, customer_phone, delivery_address, delivery_landmark, delivery_notes, delivery_latitude, delivery_longitude, delivery_zone_id, special_instructions, guest_count, table_number, subtotal_etb, total_etb, wants_whatsapp_updates, wants_sms_updates, wants_sms_marketing)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$19,$20,$21,$22) RETURNING id`,
        [reference, trackingTokenDigest, fingerprint, paymentMethod, JSON.stringify(paymentSnapshot), "unpaid", fulfillment, name, phone, fulfillment === "delivery" ? address : null, validString(body.deliveryLandmark, 200) || null, validString(body.deliveryNotes, 500) || null, fulfillment === "delivery" ? deliveryLatitude : null, fulfillment === "delivery" ? deliveryLongitude : null, deliveryZoneId, validString(body.specialInstructions, 500) || null, guestCount, validString(body.tableNumber, 40) || null, subtotal, body.wantsWhatsAppUpdates === true, body.wantsSmsUpdates === true, body.wantsSmsMarketing === true],
      );      const orderId = inserted.rows[0].id as string;
      for (const item of items) await client.query(
        "INSERT INTO public.order_items (order_id, menu_item_id, name, name_amharic, size, unit_price_etb, quantity) VALUES ($1,$2,$3,$4,$5,$6,$7)",
        [orderId, item.id, item.name, item.nameAmharic, item.size ?? null, item.price, item.quantity],
      );
      await client.query("INSERT INTO public.order_events (order_id, actor_type, event_type, status, message, customer_visible) VALUES ($1,'customer','order_received','received','Order request received — awaiting staff confirmation.',true)", [orderId]);
      if (body.wantsSmsUpdates === true) {
        await client.query(
          "INSERT INTO public.customer_notification_consents (customer_phone, channel, purpose, status, source, consent_text_version, order_id) VALUES ($1,'sms','transactional','granted','checkout','checkout-sms-transactional-v1',$2)",
          [phone, orderId],
        );
        await enqueueSms(client, { orderId, eventKey: "order-received:" + orderId, recipient: phone, message: "Cloud L received order " + reference + ". Track: https://www.cloudlrestaurant.com/#track/" + trackingToken });
      }
      if (body.wantsSmsMarketing === true) {
        await client.query(
          "INSERT INTO public.customer_notification_consents (customer_phone, channel, purpose, status, source, consent_text_version, order_id) VALUES ($1,'sms','marketing','granted','checkout','checkout-sms-marketing-v1',$2)",
          [phone, orderId],
        );
      }
      await client.query("COMMIT");
      if (body.wantsSmsUpdates === true && process.env.SMS_PROVIDER === "uplink" && process.env.UPLINK_SMS_ENABLED === "true") {
        await dispatchSmsOutbox(pool, 1, "order-received:" + orderId).catch((error) => console.error("sms_immediate_dispatch_failed", error instanceof Error ? error.message : "unknown"));
      }
      return reply(res, 201, { reference, trackingUrl: `https://www.cloudlrestaurant.com/#track/${trackingToken}`, status: "received", subtotalEtb: subtotal, currency: "ETB" });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      console.error("order_create_failed", error instanceof Error ? error.message : "unknown");
      return reply(res, 500, { error: "We could not save the order. Your cart is unchanged; please try again or use WhatsApp." });
    } finally { client.release(); }
  }

  if (action === "reservation-create") {
    if (rateLimited(req)) return reply(res, 429, { error: "Please wait a moment before trying again." });
    const name = validString(body.customerName, 120);
    const phone = normalizePhone(body.customerPhone);
    const partySize = Number(body.partySize);
    const requestedForValue = typeof body.requestedFor === "string" ? body.requestedFor : "";
    const requestedFor = new Date(requestedForValue);
    const notes = validString(body.notes, 500);
    const wantsSmsUpdates = body.wantsSmsUpdates === true;

    if (name.length < 2 || !phone) return reply(res, 400, { error: "Enter your name and an Ethiopian mobile number, such as +251 9… ." });
    if (!requestedForValue || !/(Z|[+-]\d{2}:\d{2})$/.test(requestedForValue)) {
      return reply(res, 400, { error: "Choose a valid reservation date and time." });
    }
    const validation = validateReservationRequest({ partySize, requestedFor });
    if (!validation.valid) return reply(res, 400, { error: validation.error });

    const reference = makeReference().replace(/^CL-/, "RS-");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const inserted = await client.query(
        `INSERT INTO public.reservations
           (public_reference, customer_name, customer_phone, party_size, requested_for, notes, wants_sms_updates)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         RETURNING id`,
        [reference, name, phone, partySize, requestedFor.toISOString(), notes, wantsSmsUpdates],
      );
      const reservationId = inserted.rows[0].id as string;
      await client.query(
        "INSERT INTO public.reservation_events (reservation_id, actor_type, event_type, status, message) VALUES ($1,'customer','request_created','requested','Table request received — awaiting Cloud L confirmation.')",
        [reservationId],
      );
      if (wantsSmsUpdates) {
        await client.query(
          "INSERT INTO public.customer_notification_consents (customer_phone, channel, purpose, status, source, consent_text_version, reservation_id) VALUES ($1,'sms','reservation','granted','checkout','reservation-sms-v1',$2)",
          [phone, reservationId],
        );
        const displayTime = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Africa/Addis_Ababa", dateStyle: "medium", timeStyle: "short",
        }).format(requestedFor);
        await enqueueNotification(client, {
          entityType: "reservation",
          entityId: reservationId,
          reservationId,
          channel: "sms",
          purpose: "reservation",
          eventKey: "reservation-request:" + reservationId,
          recipient: phone,
          message: "Cloud L received table request " + reference + " for " + displayTime + " (" + partySize + " guests). This is not confirmed yet; we will contact you.",
        });
      }
      await client.query("COMMIT");
      if (wantsSmsUpdates && process.env.SMS_PROVIDER === "uplink" && process.env.UPLINK_SMS_ENABLED === "true") {
        await dispatchSmsOutbox(pool, 1, "reservation-request:" + reservationId).catch((error) => console.error("sms_immediate_dispatch_failed", error instanceof Error ? error.message : "unknown"));
      }
      return reply(res, 201, { reference, status: "requested", message: "Your table request has been received. Cloud L staff will contact you to confirm availability." });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      console.error("reservation_create_failed", error instanceof Error ? error.message : "unknown");
      return reply(res, 503, { error: "We could not save your table request. Please try again or call Cloud L." });
    } finally { client.release(); }
  }

  if (action === "edit") {
    if (!customerEditingEnabled(req)) return reply(res, 503, { error: "Order editing is not currently available." });
    if (rateLimited(req)) return reply(res, 429, { error: "Please wait a moment before trying again." });
    const token = typeof body.token === "string" ? body.token : "";
    if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return reply(res, 400, { error: "Tracking link is not valid." });
    const rows = Array.isArray(body.items) ? body.items : [];
    if (rows.length < 1 || rows.length > 30) return reply(res, 400, { error: "Your edited request must contain 1–30 menu items." });
    const quantities = new Map<string, number>();
    for (const row of rows) {
      if (!row || typeof row !== "object") return reply(res, 400, { error: "One of the selected menu items is invalid." });
      const selection = row as Record<string, unknown>;
      const itemId = typeof selection.id === "string" ? selection.id : "";
      const entry = catalog.get(itemId);
      const quantity = Number(selection.quantity);
      if (!entry || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) return reply(res, 400, { error: "A menu item or quantity is no longer valid. Refresh the menu and try again." });
      const combined = (quantities.get(itemId) || 0) + quantity;
      if (combined > 10) return reply(res, 400, { error: "A menu item cannot have more than 10 portions in one request." });
      quantities.set(itemId, combined);
    }
    const items = [...quantities].map(([id, quantity]) => ({ ...catalog.get(id)!, quantity }));
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    if (!Number.isSafeInteger(subtotal) || subtotal <= 0) return reply(res, 400, { error: "The edited menu total is invalid." });

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const found = await client.query(
        "SELECT id, status, payment_status, delivery_fee_etb FROM public.orders WHERE tracking_token_hash=$1 FOR UPDATE",
        [tokenHash(token)],
      );
      if (!found.rowCount) { await client.query("ROLLBACK"); return reply(res, 404, { error: "We could not find that order." }); }
      const order = found.rows[0];
      if (!(["received", "needs_clarification"].includes(order.status) && order.payment_status === "unpaid" && order.delivery_fee_etb === null)) {
        await client.query("ROLLBACK");
        return reply(res, 409, { code: "order_not_editable", error: "This request can no longer be edited because staff may already be confirming it. Refresh the tracking page." });
      }

      const selectedItemIds = items.map((item) => item.id).sort();
      for (const itemId of selectedItemIds) await client.query(MENU_AVAILABILITY_LOCK_SQL, [itemId]);
      const availabilityResult = await client.query(
        "SELECT menu_item_id FROM public.menu_availability WHERE menu_item_id = ANY($1::text[]) AND is_sold_out=true FOR SHARE",
        [selectedItemIds],
      );
      if (availabilityResult.rowCount) {
        const soldOutNames = availabilityResult.rows.map((row) => catalog.get(row.menu_item_id as string)?.name).filter((name): name is string => typeof name === "string");
        await client.query("ROLLBACK");
        return reply(res, 409, { code: "items_sold_out", error: `Some selected items just sold out${soldOutNames.length ? `: ${soldOutNames.join(", ")}` : ""}. Adjust your request and save again.` });
      }

      const existingResult = await client.query(
        "SELECT menu_item_id, name, name_amharic, size, unit_price_etb, quantity FROM public.order_items WHERE order_id=$1 ORDER BY menu_item_id FOR UPDATE",
        [order.id],
      );
      const existing = new Map(existingResult.rows.map((row) => [String(row.menu_item_id), row]));
      const unchanged = existingResult.rows.length === items.length && items.every((item) => {
        const prior = existing.get(item.id);
        return prior
          && Number(prior.quantity) === item.quantity
          && Number(prior.unit_price_etb) === item.price
          && prior.name === item.name
          && prior.name_amharic === item.nameAmharic
          && (prior.size || null) === (item.size || null);
      });
      if (unchanged) {
        await client.query("COMMIT");
        return reply(res, 200, { changed: false, subtotalEtb: subtotal, message: "No changes were needed. Your request is still awaiting Cloud L staff confirmation." });
      }

      await client.query("DELETE FROM public.order_items WHERE order_id=$1", [order.id]);
      for (const item of items) await client.query(
        "INSERT INTO public.order_items (order_id, menu_item_id, name, name_amharic, size, unit_price_etb, quantity) VALUES ($1,$2,$3,$4,$5,$6,$7)",
        [order.id, item.id, item.name, item.nameAmharic, item.size ?? null, item.price, item.quantity],
      );
      await client.query("UPDATE public.orders SET subtotal_etb=$2, total_etb=$2, updated_at=now() WHERE id=$1", [order.id, subtotal]);
      await client.query(
        "INSERT INTO public.order_events (order_id, actor_type, event_type, status, message, customer_visible) VALUES ($1,'customer','customer_order_edited',$2,'Your requested items were updated. Cloud L will confirm availability and the final amount before preparing.',true)",
        [order.id, order.status],
      );
      await client.query("COMMIT");
      return reply(res, 200, { changed: true, subtotalEtb: subtotal, message: "Your changes were saved. Cloud L will confirm availability and the final amount." });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      console.error("order_edit_failed", error instanceof Error ? error.message : "unknown");
      return reply(res, 503, { error: "We could not save those changes. Your request is unchanged; please try again." });
    } finally { client.release(); }
  }

  if (action === "push-register" || action === "push-revoke") {
    const token = typeof body.token === "string" ? body.token : "";
    if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return reply(res, 400, { error: "Tracking link is not valid." });
    if (action === "push-register") {
      const expoPushToken = typeof body.expoPushToken === "string" ? body.expoPushToken : "";
      if (!/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9._-]{8,220}\]$/.test(expoPushToken)) {
        return reply(res, 400, { error: "The device notification token is not valid." });
      }
      const found = await pool.query("SELECT id FROM public.orders WHERE tracking_token_hash=$1", [tokenHash(token)]);
      if (!found.rowCount) return reply(res, 404, { error: "We could not find that order." });
      await pool.query(
        "INSERT INTO public.customer_push_tokens (order_id, expo_push_token, is_active, consented_at, revoked_at, updated_at) VALUES ($1,$2,true,now(),null,now()) ON CONFLICT (order_id, expo_push_token) DO UPDATE SET is_active=true, consented_at=now(), revoked_at=null, updated_at=now()",
        [found.rows[0].id, expoPushToken],
      );
      return reply(res, 200, { registered: true });
    }
    const found = await pool.query("SELECT id FROM public.orders WHERE tracking_token_hash=$1", [tokenHash(token)]);
    if (!found.rowCount) return reply(res, 404, { error: "We could not find that order." });
    await pool.query(
      "UPDATE public.customer_push_tokens SET is_active=false, revoked_at=now(), updated_at=now() WHERE order_id=$1",
      [found.rows[0].id],
    );
    return reply(res, 200, { revoked: true });
  }

  if (action === "track") {
    const token = typeof body.token === "string" ? body.token : "";
    if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return reply(res, 400, { error: "Tracking link is not valid." });
    try {
      const result = await pool.query(
        `SELECT o.public_reference, o.created_at, o.status, o.fulfillment, o.payment_method, o.payment_status, o.wants_sms_updates, o.wants_sms_marketing, o.subtotal_etb, o.delivery_fee_etb, o.total_etb, o.estimated_ready_at,
                (SELECT pa.payment_url FROM public.payment_attempts pa WHERE pa.order_id=o.id AND pa.provider='arifpay' AND pa.status IN ('created','pending','verification_pending') AND (pa.expires_at IS NULL OR pa.expires_at > now()) ORDER BY pa.created_at DESC LIMIT 1) AS arifpay_payment_url,
                (SELECT pa.payment_url FROM public.payment_attempts pa WHERE pa.order_id=o.id AND pa.provider='chapa' AND pa.status IN ('created','pending','verification_pending') AND (pa.expires_at IS NULL OR pa.expires_at > now()) ORDER BY pa.created_at DESC LIMIT 1) AS chapa_payment_url,
                CASE WHEN o.status IN ('confirmed','preparing','ready_for_pickup','out_for_delivery','delivered','completed') THEN COALESCE(NULLIF(o.payment_destination_snapshot,'{}'::jsonb),jsonb_build_object('id',p.id,'label',p.label,'payment_type',p.payment_type,'bank_name',p.bank_name,'recipient_name',p.recipient_name,'phone_number',p.phone_number,'account_number',p.account_number,'merchant_id',p.merchant_id,'instructions',p.instructions,'qr_asset_id',p.qr_asset_id)) || jsonb_build_object('qr_code_data_url', q.data_url) ELSE jsonb_build_object('id',COALESCE(o.payment_destination_snapshot->>'id',p.id),'label',COALESCE(o.payment_destination_snapshot->>'label',p.label),'payment_type',COALESCE(o.payment_destination_snapshot->>'payment_type',p.payment_type)) END AS payment_destination_snapshot,
                (SELECT json_build_object('rating', f.rating, 'comment', f.comment) FROM public.order_feedback f WHERE f.order_id=o.id) AS feedback,
                COALESCE(json_agg(json_build_object('menuItemId', i.menu_item_id, 'name', i.name, 'nameAmharic', i.name_amharic, 'size', i.size, 'quantity', i.quantity, 'unitPriceEtb', i.unit_price_etb, 'lineTotalEtb', i.line_total_etb) ORDER BY i.id) FILTER (WHERE i.id IS NOT NULL), '[]') AS items,
                COALESCE((SELECT json_agg(json_build_object('at', e.created_at, 'status', e.status, 'message', e.message) ORDER BY e.created_at) FROM public.order_events e WHERE e.order_id=o.id AND e.customer_visible=true), '[]') AS events
         FROM public.orders o LEFT JOIN public.order_items i ON i.order_id=o.id LEFT JOIN public.payment_methods p ON p.id=o.payment_method LEFT JOIN public.payment_qr_assets q ON q.id=COALESCE(NULLIF(o.payment_destination_snapshot->>'qr_asset_id',''),p.qr_asset_id) WHERE o.tracking_token_hash=$1 GROUP BY o.id,p.id,q.data_url`,
        [tokenHash(token)],
      );
      if (!result.rowCount) return reply(res, 404, { error: "We could not find that order. Check the private tracking link." });
      const order = result.rows[0] as Record<string, unknown> & { items?: HistoricalOrderItem[] };
      const historicalItems = Array.isArray(order.items) ? order.items : [];
      const reorderItems = new Map<string, CatalogEntry & { quantity: number }>();
      const reorderWarnings: string[] = [];
      for (const item of historicalItems) {
        const currentItem = typeof item.menuItemId === "string" ? catalog.get(item.menuItemId) : undefined;
        const label = `${item.name}${item.size ? ` (${item.size})` : ""}`;
        if (!currentItem) {
          reorderWarnings.push(`${label} — no longer on the current menu`);
          continue;
        }
        const previousQuantity = reorderItems.get(currentItem.id)?.quantity ?? 0;
        const requestedQuantity = previousQuantity + (Number.isInteger(item.quantity) && item.quantity > 0 ? item.quantity : 1);
        if (requestedQuantity > 10) reorderWarnings.push(`${currentItem.name} — quantity limited to 10`);
        reorderItems.set(currentItem.id, { ...currentItem, quantity: Math.min(10, requestedQuantity) });
      }
      const displayItems = historicalItems.map((item) => ({ name: item.name, nameAmharic: item.nameAmharic, size: item.size, quantity: item.quantity, unitPriceEtb: item.unitPriceEtb, lineTotalEtb: item.lineTotalEtb }));
      const editable = customerEditingEnabled(req)
        && ["received", "needs_clarification"].includes(String(order.status))
        && order.payment_status === "unpaid"
        && order.delivery_fee_etb === null;
      return reply(res, 200, {
        order: {
          public_reference: order.public_reference,
          created_at: order.created_at,
          status: order.status,
          fulfillment: order.fulfillment,
          payment_method: order.payment_method,
          payment_status: order.payment_status,
          payment_destination_snapshot: order.payment_destination_snapshot,
          subtotal_etb: order.subtotal_etb,
          delivery_fee_etb: order.delivery_fee_etb,
          total_etb: order.total_etb,
          estimated_ready_at: order.estimated_ready_at,
          arifpay_payment_url: order.arifpay_payment_url,
          feedback: order.feedback,
          wants_sms_updates: order.wants_sms_updates,
          wants_sms_marketing: order.wants_sms_marketing,
          items: displayItems,
          events: order.events,
          reorderItems: [...reorderItems.values()],
          reorderWarnings: [...new Set(reorderWarnings)],
          editable,
        },
      });
    } catch (error) {
      console.error("order_track_failed", error instanceof Error ? error.message : "unknown");
      return reply(res, 503, { error: "Tracking is temporarily unavailable. Please try again shortly." });
    }
  }

  if (action === "payment-reference") {
    const token = typeof body.token === "string" ? body.token : "";
    const paymentReference = validString(body.paymentReference, 100);
    if (!/^[A-Za-z0-9_-]{40,50}$/.test(token) || paymentReference.length < 4) return reply(res, 400, { error: "Enter the transaction reference or receipt ID shown by your payment method." });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query("SELECT id, payment_method, payment_status FROM public.orders WHERE tracking_token_hash=$1 FOR UPDATE", [tokenHash(token)]);
      if (!result.rowCount) { await client.query("ROLLBACK"); return reply(res, 404, { error: "We could not find that order." }); }
      const order = result.rows[0];
      if (order.payment_method === "cash" || ["arifpay_checkout", "chapa_checkout"].includes(order.payment_method) || !["awaiting_transfer", "submitted"].includes(order.payment_status)) { await client.query("ROLLBACK"); return reply(res, 409, { error: "This order is not waiting for a manual payment reference." }); }
      await client.query("UPDATE public.orders SET customer_payment_reference=$2, customer_payment_submitted_at=now(), payment_status='submitted', updated_at=now() WHERE id=$1", [order.id, paymentReference]);
      await client.query("INSERT INTO public.order_events (order_id, actor_type, event_type, message, customer_visible) VALUES ($1,'customer','payment_submitted','Manual payment reference submitted — awaiting staff verification.',true)", [order.id]);
      await client.query("COMMIT");
      return reply(res, 200, { paymentStatus: "submitted", message: "Reference received. Cloud L staff will verify the transfer manually." });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      console.error("payment_reference_failed", error instanceof Error ? error.message : "unknown");
      return reply(res, 503, { error: "We could not record that reference just now. Please try again." });
    } finally { client.release(); }
  }

  if (action === "sms-preferences") {
    const token = typeof body.token === "string" ? body.token : "";
    if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return reply(res, 400, { error: "Tracking link is not valid." });
    if (typeof body.wantsSmsUpdates !== "boolean" || typeof body.wantsSmsMarketing !== "boolean") {
      return reply(res, 400, { error: "Choose both order-update and offers preferences." });
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const found = await client.query("SELECT id, customer_phone FROM public.orders WHERE tracking_token_hash=$1 FOR UPDATE", [tokenHash(token)]);
      if (!found.rowCount) { await client.query("ROLLBACK"); return reply(res, 404, { error: "We could not find that order." }); }
      const order = found.rows[0];
      await client.query(
        "INSERT INTO public.customer_notification_consents (customer_phone, channel, purpose, status, source, consent_text_version, order_id) VALUES ($1,'sms','transactional',$2,'customer_request','tracking-preferences-v1',$3),($1,'sms','marketing',$4,'customer_request','tracking-preferences-v1',$3)",
        [order.customer_phone, body.wantsSmsUpdates ? "granted" : "revoked", order.id, body.wantsSmsMarketing ? "granted" : "revoked"],
      );
      await client.query(
        "UPDATE public.orders SET wants_sms_updates=$2, wants_sms_marketing=$3, updated_at=now() WHERE id=$1",
        [order.id, body.wantsSmsUpdates, body.wantsSmsMarketing],
      );
      if (!body.wantsSmsUpdates) {
        await client.query(
          "UPDATE public.orders SET wants_sms_updates=false, updated_at=now() WHERE customer_phone=$1 AND id<>$2 AND status NOT IN ('completed','delivered','declined','cancelled')",
          [order.customer_phone, order.id],
        );
      }
      await client.query("COMMIT");
      return reply(res, 200, { saved: true, message: "Your SMS preferences have been updated." });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      console.error("sms_preferences_update_failed", error instanceof Error ? error.message : "unknown");
      return reply(res, 503, { error: "We could not update your preferences. Please try again." });
    } finally { client.release(); }
  }

  if (action === "feedback") {
    const token = typeof body.token === "string" ? body.token : "";
    const rating = Number(body.rating);
    const comment = validString(body.comment, 1000);
    if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return reply(res, 400, { error: "Tracking link is not valid." });
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return reply(res, 400, { error: "Choose a rating from 1 to 5." });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const found = await client.query("SELECT id, status FROM public.orders WHERE tracking_token_hash=$1 FOR UPDATE", [tokenHash(token)]);
      if (!found.rowCount) { await client.query("ROLLBACK"); return reply(res, 404, { error: "We could not find that order." }); }
      const order = found.rows[0];
      if (!["delivered", "completed"].includes(order.status)) {
        await client.query("ROLLBACK");
        return reply(res, 409, { error: "Feedback is available after your order has been delivered or completed." });
      }
      await client.query(
        `INSERT INTO public.order_feedback (order_id, rating, comment)
         VALUES ($1,$2,$3)
         ON CONFLICT (order_id) DO UPDATE SET rating=EXCLUDED.rating, comment=EXCLUDED.comment, updated_at=now()`,
        [order.id, rating, comment],
      );
      await client.query("COMMIT");
      return reply(res, 200, { saved: true, message: "Thank you. Your feedback helps Cloud L improve." });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      console.error("order_feedback_failed", error instanceof Error ? error.message : "unknown");
      return reply(res, 503, { error: "We could not save your feedback. Please try again." });
    } finally { client.release(); }
  }

  return reply(res, 400, { error: "Choose a supported order or reservation action." });
}
