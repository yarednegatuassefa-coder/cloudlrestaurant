export const CLOUDL_API_ORIGIN = "https://www.cloudlrestaurant.com";

export type MenuItem = {
  id: string;
  name: string;
  nameAmharic: string;
  priceEtb: number;
  size?: string;
  category?: "Non-fasting" | "Fasting" | "American" | "Drinks";
  categoryAmharic?: string;
  imageUrl?: string;
};
export type CustomerMenu = { currency: "ETB"; items: MenuItem[] };
export type MenuAvailability = { soldOutItemIds: string[] };
export type PaymentMethod = { id: string; label: string; payment_type: "cash" | "manual_transfer" };
export type Fulfillment = "pickup" | "delivery" | "dine_in";

export type CreateOrderPayload = {
  action: "create";
  customerName: string;
  customerPhone: string;
  fulfillment: Fulfillment;
  paymentMethod: string;
  deliveryAddress: string;
  deliveryLandmark: string;
  deliveryNotes: string;
  deliveryLatitude: number | null;
  deliveryLongitude: number | null;
  specialInstructions: string;
  guestCount: number | null;
  tableNumber: string;
  wantsWhatsAppUpdates: boolean;
  wantsSmsUpdates: boolean;
  wantsSmsMarketing: boolean;
  items: Array<{ id: string; quantity: number }>;
  trackingToken: string;
};
export type CreateOrderResponse = {
  reference: string;
  trackingUrl: string;
  status: string;
  subtotalEtb: number;
  currency: "ETB";
};
export type PaymentDestination = {
  id?: string;
  label?: string;
  payment_type?: "cash" | "manual_transfer";
  bank_name?: string | null;
  recipient_name?: string | null;
  phone_number?: string | null;
  account_number?: string | null;
  merchant_id?: string | null;
  instructions?: string | null;
  qr_asset_id?: string | null;
  qr_code_data_url?: string | null;
};
export type TrackedOrder = {
  public_reference: string;
  created_at: string;
  status: string;
  fulfillment: Fulfillment;
  payment_method: string;
  payment_status: string;
  payment_destination_snapshot: PaymentDestination | null;
  subtotal_etb: number;
  delivery_fee_etb: number | null;
  total_etb: number | null;
  estimated_ready_at: string | null;
  feedback: { rating: number; comment: string | null } | null;
  wants_sms_updates: boolean;
  wants_sms_marketing: boolean;
  items: Array<{ name: string; nameAmharic: string; size: string | null; quantity: number; unitPriceEtb: number; lineTotalEtb: number }>;
  events: Array<{ at: string; status: string; message: string }>;
  editable: boolean;
  reorderItems?: Array<{ id: string; name: string; nameAmharic: string; price: number; quantity: number; size?: string }>;
  reorderWarnings?: string[];
};

export class CloudLApiError extends Error {
  constructor(message: string, readonly status?: number, readonly code?: string) {
    super(message);
    this.name = "CloudLApiError";
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${CLOUDL_API_ORIGIN}${path}`, {
      ...init,
      headers: { Accept: "application/json", ...(init?.body ? { "Content-Type": "application/json" } : {}), ...init?.headers },
    });
  } catch {
    throw new CloudLApiError("Could not connect to Cloud L. Check your connection and try again.");
  }
  let data: unknown;
  try { data = await response.json(); }
  catch { throw new CloudLApiError("Cloud L returned an unreadable response.", response.status); }
  if (!response.ok) {
    const message = data && typeof data === "object" && "error" in data && typeof data.error === "string"
      ? data.error : "Cloud L could not complete that request.";
    const code = data && typeof data === "object" && "code" in data && typeof data.code === "string" ? data.code : undefined;
    throw new CloudLApiError(message, response.status, code);
  }
  return data as T;
}

export function getMenu() { return requestJson<CustomerMenu>("/api/menu"); }
export function getMenuAvailability() { return requestJson<MenuAvailability>("/api/menu-availability"); }
export async function getPaymentMethods() {
  const result = await requestJson<{ methods: PaymentMethod[] }>("/api/payment-methods");
  return result.methods.filter((method) => method && typeof method.id === "string" && typeof method.label === "string" && (method.payment_type === "cash" || method.payment_type === "manual_transfer"));
}
export function registerPushToken(token: string, expoPushToken: string) {\n  return requestJson<{ registered: boolean }>("/api/orders", { method: "POST", body: JSON.stringify({ action: "push-register", token, expoPushToken }) });\n}\n\nexport function revokePushToken(token: string) {\n  return requestJson<{ revoked: boolean }>("/api/orders", { method: "POST", body: JSON.stringify({ action: "push-revoke", token }) });\n}\n\nexport function createOrder(payload: CreateOrderPayload) {
  return requestJson<CreateOrderResponse>("/api/orders", { method: "POST", body: JSON.stringify(payload) });
}
export async function trackOrder(token: string) {
  const result = await requestJson<{ order: TrackedOrder }>("/api/orders", { method: "POST", body: JSON.stringify({ action: "track", token }) });
  return result.order;
}
export function editOrderItems(token: string, items: Array<{ id: string; quantity: number }>) {
  return requestJson<{ changed: boolean; subtotalEtb: number; message: string }>("/api/orders", { method: "POST", body: JSON.stringify({ action: "edit", token, items }) });
}

export function submitPaymentReference(token: string, paymentReference: string) {
  return requestJson<{ paymentStatus: string; message: string }>("/api/orders", { method: "POST", body: JSON.stringify({ action: "payment-reference", token, paymentReference }) });
}

export function saveSmsPreferences(token: string, wantsSmsUpdates: boolean, wantsSmsMarketing: boolean) {
  return requestJson<{ saved: boolean; message: string }>("/api/orders", { method: "POST", body: JSON.stringify({ action: "sms-preferences", token, wantsSmsUpdates, wantsSmsMarketing }) });
}

export function submitOrderFeedback(token: string, rating: number, comment: string) {
  return requestJson<{ saved: boolean; message: string }>("/api/orders", { method: "POST", body: JSON.stringify({ action: "feedback", token, rating, comment }) });
}

export type CreateReservationPayload = {
  action: "reservation-create";
  customerName: string;
  customerPhone: string;
  partySize: number;
  requestedFor: string;
  notes: string;
  wantsSmsUpdates: boolean;
};
export type CreateReservationResponse = {
  reference: string;
  status: "requested";
  message: string;
};

export function createReservation(payload: CreateReservationPayload) {
  return requestJson<CreateReservationResponse>("/api/orders", { method: "POST", body: JSON.stringify(payload) });
}
