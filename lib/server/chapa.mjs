import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const API_ORIGIN = "https://api.chapa.global";
const CHECKOUT_HOST = "checkout.chapa.global";

export function resolveChapaConfig({ enabled, environment, privateKey, webhookSecret }) {
  if (enabled !== true) throw new Error("Chapa is not enabled.");
  if (!["test", "live"].includes(environment)) throw new Error("Chapa environment must be test or live.");
  if (typeof privateKey !== "string" || privateKey.length < 16) throw new Error("Chapa private key is not configured.");
  if (environment === "live" && (typeof webhookSecret !== "string" || webhookSecret.length < 32)) {
    throw new Error("A high-entropy Chapa webhook secret is required for live payments.");
  }
  return { environment, privateKey, webhookSecret: webhookSecret || "" };
}

export function assertChapaConfigured() { config(); }

function config() {
  return resolveChapaConfig({
    enabled: process.env.CHAPA_ENABLED === "true",
    environment: process.env.CHAPA_ENV || "test",
    privateKey: process.env.CHAPA_PRIVATE_KEY || "",
    webhookSecret: process.env.CHAPA_WEBHOOK_SECRET || "",
  });
}

function safeCheckoutUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== CHECKOUT_HOST || url.username || url.password || url.port) return null;
    return url.toString();
  } catch { return null; }
}

async function request(path, init = {}) {
  const { privateKey } = config();
  const response = await fetch(new URL(path, API_ORIGIN), {
    ...init,
    signal: AbortSignal.timeout(15_000),
    headers: {
      Accept: "application/json",
      Authorization: \`Bearer \${privateKey}\`,
      ...(init.headers || {}),
    },
  });
  const raw = await response.text();
  let payload;
  try { payload = raw ? JSON.parse(raw) : {}; }
  catch { throw new Error(\`Chapa returned a non-JSON response (HTTP \${response.status}).\`); }
  if (!response.ok || payload?.status !== "success") {
    const message = typeof payload?.message === "string" ? payload.message : \`Chapa request failed (HTTP \${response.status}).\`;
    throw new Error(message.slice(0, 240));
  }
  return payload;
}

export function createMerchantReference() {
  return \`CL\${randomBytes(9).toString("hex").toUpperCase()}\`;
}

export function redactChapaSensitiveData(value) {
  const sensitive = /(?:phone|mobile|email|customer|payer|recipient|account|address|full.?name|first.?name|last.?name|token|secret|authorization|card|pin)/i;
  if (Array.isArray(value)) return value.map(redactChapaSensitiveData);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [
      key, sensitive.test(key) ? "[REDACTED]" : redactChapaSensitiveData(entry),
    ]));
  }
  return value;
}

export async function createHostedPayment({ orderId, orderReference, customerName, phone, totalEtb, merchantReference, idempotencyKey }) {
  const { environment } = config();
  if (!Number.isSafeInteger(totalEtb) || totalEtb <= 0 || totalEtb > Math.floor(Number.MAX_SAFE_INTEGER / 100)) {
    throw new Error("Chapa amount is invalid.");
  }
  const origin = process.env.CHAPA_PUBLIC_ORIGIN || "https://www.cloudlrestaurant.com";
  if (!["https://www.cloudlrestaurant.com", "https://cloudlrestaurant.com"].includes(origin)) {
    throw new Error("Chapa return origin is not approved.");
  }
  const parts = String(customerName || "").trim().split(/\s+/);
  const firstName = parts.shift() || "Cloud";
  const lastName = parts.join(" ") || "L Customer";
  const body = {
    amount: totalEtb * 100,
    currency: "ETB",
    merchant_reference: merchantReference,
    customer: {
      first_name: firstName.slice(0, 80),
      last_name: lastName.slice(0, 120),
      phone_number: String(phone || "").replace(/^\+/, ""),
    },
    return_url: \`\${origin}/#payment-return\`,
    meta: { order_id: orderId, order_reference: orderReference },
    customization: {
      title: "Cloud L Restaurant",
      description: \`Payment for Cloud L order \${orderReference}\`,
    },
  };
  const response = await request("/v2/payments/hosted", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify(body),
  });
  const data = response.data && typeof response.data === "object" ? response.data : {};
  const checkoutUrl = safeCheckoutUrl(data.checkout_url);
  const paymentReference = checkoutUrl ? new URL(checkoutUrl).pathname.split("/").filter(Boolean).at(-1) : null;
  if (!checkoutUrl || !paymentReference) throw new Error("Chapa response did not include a valid hosted checkout URL.");
  return {
    checkoutUrl,
    paymentReference,
    expiresAt: typeof data.expires_at === "string" ? data.expires_at : null,
    environment,
    response,
  };
}

export async function verifyPayment(paymentReference) {
  if (typeof paymentReference !== "string" || !/^[A-Za-z0-9_-]{1,160}$/.test(paymentReference)) {
    throw new Error("Chapa payment reference is invalid.");
  }
  return request(\`/v2/payments/\${encodeURIComponent(paymentReference)}/verify\`, { method: "GET" });
}

export function extractPaymentFields(payload) {
  const root = payload && typeof payload === "object" ? payload : {};
  const data = root.data && typeof root.data === "object" ? root.data : {};
  const amount = Number(data.amount);
  return {
    operationSuccess: root.status === "success",
    paymentStatus: String(data.status || "").toUpperCase(),
    paymentReference: typeof data.chapa_reference === "string" ? data.chapa_reference : null,
    merchantReference: typeof data.merchant_reference === "string" ? data.merchant_reference : null,
    processorReference: typeof data.processor_reference === "string" ? data.processor_reference : null,
    amountCents: Number.isSafeInteger(amount) ? amount : null,
    currency: String(data.currency || "").toUpperCase(),
    serviceFeeCents: Number.isSafeInteger(Number(data.service_fee)) ? Number(data.service_fee) : null,
  };
}

export function isVerifiedPaymentSuccess(fields, expected) {
  return fields.operationSuccess === true
    && fields.paymentStatus === "SUCCESS"
    && fields.merchantReference === expected.merchantReference
    && fields.amountCents === expected.amountEtb * 100
    && fields.currency === "ETB"
    && (!expected.paymentReference || fields.paymentReference === expected.paymentReference);
}

export function verifyWebhookSignature(rawBody, suppliedSignature, secret = config().webhookSecret) {
  if (!Buffer.isBuffer(rawBody) || typeof suppliedSignature !== "string" || !/^[a-f0-9]{64}$/i.test(suppliedSignature)) return false;
  if (typeof secret !== "string" || secret.length < 32) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest();
  const supplied = Buffer.from(suppliedSignature, "hex");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function buildWebhookEventKey(rawBody) {
  return createHash("sha256").update(rawBody).digest("hex");
}

export function webhookModeMatches(payload, environment = config().environment) {
  if (payload?.mode === undefined || payload?.mode === null || payload.mode === "") return true;
  return String(payload.mode).toLowerCase() === environment;
}
