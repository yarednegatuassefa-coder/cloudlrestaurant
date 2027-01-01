import { createHash, randomBytes } from "node:crypto";
import { isIP } from "node:net";

export function resolveArifPayGatewayConfig({ baseUrl, apiKey, environment, allowedHosts = [] }) {
  if (!["sandbox", "production"].includes(environment)) throw new Error("ArifPay environment must be sandbox or production.");
  let parsed;
  try { parsed = new URL(baseUrl || ""); } catch { throw new Error("ArifPay base URL must be an absolute HTTPS URL."); }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash || parsed.port
    || isIP(parsed.hostname.replace(/^\[|\]$/g, "")) !== 0 || parsed.hostname === "localhost") {
    throw new Error("ArifPay base URL must be a clean HTTPS gateway origin.");
  }
  if (environment === "sandbox" && parsed.hostname !== "gateway.arifpay.org") {
    throw new Error("Sandbox must use https://gateway.arifpay.org.");
  }
  if (environment === "production") {
    const approved = new Set(allowedHosts.map((host) => String(host).trim().toLowerCase()).filter(Boolean));
    if (parsed.hostname !== "gateway.arifpay.net" || !approved.has("gateway.arifpay.net")) {
      throw new Error("Production gateway must be the ArifPay-confirmed https://gateway.arifpay.net host and appear in ARIFPAY_ALLOWED_HOSTS.");
    }
  }
  if (typeof apiKey !== "string" || apiKey.length < 16) throw new Error("ArifPay API key is not configured.");
  return { baseUrl: parsed.origin, apiKey, environment };
}

export function assertArifPayConfigured() { config(); }

function config() {
  if (process.env.ARIFPAY_ENABLED !== "true") throw new Error("ArifPay checkout is not enabled.");
  const env = process.env.ARIFPAY_ENV || "sandbox";
  const resolved = resolveArifPayGatewayConfig({
    baseUrl: process.env.ARIFPAY_BASE_URL,
    apiKey: process.env.ARIFPAY_API_KEY || "",
    environment: env,
    allowedHosts: (process.env.ARIFPAY_ALLOWED_HOSTS || "").split(","),
  });
  if (env === "production") {
    if ((process.env.ARIFPAY_WEBHOOK_TOKEN || "").length < 32) throw new Error("A high-entropy production webhook token is required.");
    if (!resolveArifPayWebhookHeaderName(process.env.ARIFPAY_WEBHOOK_HEADER_NAME)) throw new Error("The exact ArifPay production webhook header name must be configured.");
    if (process.env.ARIFPAY_LIVE_WEBHOOK_CONFIRMED !== "true") throw new Error("Live C2B webhook delivery and authentication have not been confirmed.");
    if (process.env.ARIFPAY_SETTLEMENT_CONFIRMED !== "true") throw new Error("Cloud L settlement configuration has not been confirmed.");
  }
  return resolved;
}

async function request(path, init = {}) {
  const { baseUrl, apiKey } = config();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(new URL(path, baseUrl), {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "x-arifpay-key": apiKey,
        ...(init.headers || {}),
      },
    });
    const text = await response.text();
    let data;
    try { data = text ? JSON.parse(text) : {}; } catch { throw new Error("ArifPay returned a non-JSON response."); }
    if (!response.ok || data?.error === true) {
      const message = typeof data?.msg === "string" ? data.msg : `ArifPay request failed (HTTP ${response.status}).`;
      throw new Error(message.slice(0, 240));
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

function dataObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

export function redactArifPaySensitiveData(value) {
  const sensitiveKey = /(?:phone|mobile|email|customer|payer|recipient|account|wallet|address|full.?name|first.?name|last.?name|token|secret|authorization|card|pin)/i;
  if (Array.isArray(value)) return value.map(redactArifPaySensitiveData);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [
      key,
      sensitiveKey.test(key) ? "[REDACTED]" : redactArifPaySensitiveData(entry),
    ]));
  }
  return value;
}

export function resolveArifPayWebhookHeaderName(value) {
  if (typeof value !== "string") return null;
  const name = value.trim().toLowerCase();
  return /^[!#$%&'*+.^_`|~0-9a-z-]+$/.test(name) ? name : null;
}

export function safeHttpsUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.toString() : null;
  } catch { return null; }
}


export function buildWebhookEventKey(payload) {
  const root = dataObject(payload);
  const data = dataObject(root.data);
  const transaction = dataObject(data.transaction || root.transaction);
  const pick = (...values) => values.find((value) => typeof value === "string" && value.length > 0) || "";
  const sessionId = pick(root.sessionId, root.SessionId, root.uuid, data.sessionId, data.SessionId, data.uuid);
  const nonce = pick(root.nonce, data.nonce);
  const transactionId = pick(transaction.transactionId, transaction.transaction_id, transaction.txId, data.transactionId, root.transactionId, root.transaction_id);
  const status = pick(transaction.transactionStatus, transaction.status, data.transactionStatus, data.status, root.transactionStatus, root.status).toUpperCase();
  const identity = transactionId
    ? ["arifpay", "transaction", transactionId, status].join("\\0")
    : sessionId
      ? ["arifpay", "session", sessionId, nonce, status].join("\\0")
      : ["arifpay", "payload", JSON.stringify(root)].join("\\0");
  return createHash("sha256").update(identity).digest("hex");
}

export function createNonce() {
  return `cl_${randomBytes(24).toString("hex")}`;
}

export async function createCheckoutSession({ orderReference, phone, items, totalEtb, nonce }) {
  const { environment } = config();
  const origin = process.env.CLOUDL_PUBLIC_ORIGIN || "https://www.cloudlrestaurant.com";
  if (!["https://www.cloudlrestaurant.com", "https://cloudlrestaurant.com"].includes(origin)) throw new Error("Cloud L public origin is not approved.");
  const expireDate = new Date(Date.now() + 15 * 60_000).toISOString();
  const requestBody = {
    cancelUrl: `${origin}/#payment-cancelled`,
    phone: phone.replace(/\D/g, ""),
    email: process.env.ARIFPAY_CONTACT_EMAIL || "admin@cloudlrestaurant.com",
    nonce,
    errorUrl: `${origin}/#payment-error`,
    notifyUrl: `${origin}/api/webhooks/arifpay`,
    successUrl: `${origin}/#payment-return`,
    expireDate,
    items: [
      ...items.map((item) => ({
        name: String(item.name).slice(0, 120),
        quantity: Number(item.quantity),
        price: Number(item.unit_price_etb),
        description: `Cloud L order ${orderReference}`,
      })),
      ...(totalEtb - items.reduce((sum, item) => sum + Number(item.unit_price_etb) * Number(item.quantity), 0) > 0
        ? [{ name: "Delivery", quantity: 1, price: totalEtb - items.reduce((sum, item) => sum + Number(item.unit_price_etb) * Number(item.quantity), 0), description: `Delivery for ${orderReference}` }]
        : []),
    ],
    lang: "EN",
  };
  const response = dataObject(await request("/api/checkout/session", { method: "POST", body: JSON.stringify(requestBody) }));
  const data = dataObject(response.data);
  const sessionId = [data.sessionId, data.SessionId, data.uuid, response.sessionId, response.SessionId, response.uuid].find((v) => typeof v === "string" && v.length > 0);
  const paymentUrl = [data.paymentUrl, data.approvalUrl, response.paymentUrl, response.approvalUrl].map(safeHttpsUrl).find(Boolean);
  if (!sessionId || !paymentUrl) {
    const error = new Error("ArifPay session response did not include a recognized session ID and hosted payment URL.");
    error.providerResponse = response;
    throw error;
  }
  return { sessionId, paymentUrl, expiresAt: expireDate, environment, response };
}

export function buildVerifySessionPath(sessionId) {
  if (typeof sessionId !== "string" || !sessionId.trim()) throw new Error("ArifPay session ID is required.");
  return `/api/verify/transaction?uuid=${encodeURIComponent(sessionId)}`;
}

export async function verifyCheckoutSession(sessionId) {
  return request(buildVerifySessionPath(sessionId), { method: "GET" });
}

export async function verifyCheckoutByNonce(nonce) {
  return request(`/api/checkout/getSessionByNonce/${encodeURIComponent(nonce)}`, { method: "GET" });
}

export function extractVerificationFields(payload) {
  const root = dataObject(payload);
  const data = dataObject(root.data);
  const transaction = dataObject(data.transaction || root.transaction);
  const sources = [transaction, data, root];
  const pick = (...keys) => {
    for (const source of sources) for (const key of keys) {
      const value = source[key];
      if (value !== undefined && value !== null && value !== "") return value;
    }
    return null;
  };
  const amountRaw = pick("totalAmount", "amount", "paidAmount");
  const amount = amountRaw === null ? null : Number(amountRaw);
  return {
    apiError: root.error === true,
    sessionId: pick("sessionId", "SessionId", "uuid"),
    nonce: pick("nonce", "merchantReference"),
    transactionId: pick("transactionId", "transaction_id", "txId"),
    status: String(pick("transactionStatus", "status", "paymentStatus") || "").toUpperCase(),
    amount: Number.isFinite(amount) ? amount : null,
    currency: String(pick("currency", "currencyCode") || "").toUpperCase(),
  };
}

export function isVerifiedSuccess(fields, expected) {
  const success = new Set(["SUCCESS", "SUCCESSFUL", "COMPLETED", "PAID"]);
  return !fields.apiError
    && success.has(fields.status)
    && fields.sessionId === expected.sessionId
    && fields.nonce === expected.nonce
    && fields.amount === expected.amount
    && (!fields.currency || fields.currency === "ETB")
    && typeof fields.transactionId === "string"
    && fields.transactionId.length > 0;
}

export function isOrderEligibleForPaymentConfirmation(order, expectedAmount) {
  return Boolean(order)
    && order.payment_method === "arifpay_checkout"
    && Number(order.total_etb) === Number(expectedAmount);
}

export function requiresArifPayRefundReview(orderStatus) {
  return ["cancelled", "declined"].includes(String(orderStatus || "").toLowerCase());
}

export function classifyVerificationAttempt(fields, verified) {
  if (verified) return "paid";
  const status = String(fields.status || "").toUpperCase();
  if (["FAILED", "FAILURE", "DECLINED", "REJECTED"].includes(status)) return "failed";
  if (["EXPIRED", "TIMEOUT"].includes(status)) return "expired";
  if (["CANCELLED", "CANCELED"].includes(status)) return "cancelled";
  if (["PENDING", "PROCESSING", "INITIATED", "IN_PROGRESS"].includes(status)) return "pending";
  return "verification_pending";
}
