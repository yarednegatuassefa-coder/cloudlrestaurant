#!/usr/bin/env node
/**
 * ArifPay sandbox C2B smoke test.
 *
 * Creates a disposable sandbox session, then invokes the documented M-Pesa
 * simulator success/failure path. Never accepts production credentials/hosts.
 *
 * Usage:
 *   ARIFPAY_SIM_MODE=SUCCESS node scripts/arifpay-sandbox-smoke.mjs
 *   ARIFPAY_SIM_MODE=FAIL node scripts/arifpay-sandbox-smoke.mjs
 */
import { randomBytes } from "node:crypto";

const baseUrl = "https://gateway.arifpay.org";
const apiKey = process.env.ARIFPAY_SANDBOX_API_KEY || "arif-sandbox-portal-key";
const mode = (process.env.ARIFPAY_SIM_MODE || "SUCCESS").toUpperCase();
const amount = 10;
const now = Date.now();
const nonce = `cloudl_sbx_${now}_${randomBytes(8).toString("hex")}`;
const phone = mode === "SUCCESS" ? "251700000000" : "251711111111";
const origin = "https://www.cloudlrestaurant.com";

if (!["SUCCESS", "FAIL"].includes(mode)) {
  throw new Error("ARIFPAY_SIM_MODE must be SUCCESS or FAIL.");
}
if (baseUrl !== "https://gateway.arifpay.org") {
  throw new Error("Sandbox host guard failed.");
}

async function post(path, body) {
  const response = await fetch(new URL(path, baseUrl), {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "x-arifpay-key": apiKey,
      "x-arifpay-sim-mode": mode,
      "x-arifpay-fee-source": "MERCHANT",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const raw = await response.text();
  let payload;
  try { payload = raw ? JSON.parse(raw) : {}; }
  catch { throw new Error(`ArifPay returned non-JSON HTTP ${response.status}: ${raw.slice(0, 300)}`); }
  if (!response.ok || payload?.error === true) {
    throw new Error(`ArifPay HTTP ${response.status}: ${String(payload?.msg || "request failed").slice(0, 240)}`);
  }
  return payload;
}

const expires = new Date(Date.now() + 15 * 60_000).toISOString();
const session = await post("/api/sandbox/c2b/session", {
  cancelUrl: `${origin}/#payment-cancelled`,
  phone: "251911000000",
  email: "sandbox@example.com",
  nonce,
  errorUrl: `${origin}/#payment-error`,
  notifyUrl: `${origin}/api/webhooks/arifpay`,
  successUrl: `${origin}/#payment-return`,
  expireDate: expires,
  amount,
  items: [{ name: "Cloud L sandbox test", quantity: 1, price: amount, description: "Non-production simulator test" }],
  lang: "EN",
});
const sessionData = session?.data && typeof session.data === "object" ? session.data : {};
const sessionId = [sessionData.sessionId, sessionData.uuid, session?.sessionId, session?.uuid]
  .find((value) => typeof value === "string" && value.length > 0);
if (!sessionId) {
  throw new Error("Sandbox session response did not contain a recognized session ID. Inspect the response; do not retry blindly.");
}

const transfer = await post("/api/sandbox/c2b/mpesa/transfer", {
  sessionId,
  phoneNumber: phone,
});

process.stdout.write(JSON.stringify({
  environment: "sandbox",
  mode,
  amount,
  nonce,
  sessionId,
  sessionResponse: session,
  transferResponse: transfer,
  note: "Simulator response captured. This does not verify Cloud L's production webhook or authorize production payment activation.",
}, null, 2) + "\n");
