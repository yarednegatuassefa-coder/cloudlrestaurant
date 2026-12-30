#!/usr/bin/env node
/**
 * ArifPay sandbox C2B M-Pesa simulator smoke test.
 * Uses only the published sandbox host/key. No production credentials or order DB.
 *
 *   ARIFPAY_SIM_MODE=SUCCESS node scripts/arifpay-sandbox-smoke.mjs
 *   ARIFPAY_SIM_MODE=FAIL node scripts/arifpay-sandbox-smoke.mjs
 */
import { randomBytes } from "node:crypto";

const baseUrl = "https://gateway.arifpay.org";
const apiKey = process.env.ARIFPAY_SANDBOX_API_KEY || "arif-sandbox-portal-key";
const mode = (process.env.ARIFPAY_SIM_MODE || "SUCCESS").toUpperCase();
const amount = 10;
const nonce = "nonce_" + Date.now() + "_" + randomBytes(8).toString("hex");
const origin = "https://payment.arifpay.org";

if (!["SUCCESS", "FAIL"].includes(mode)) throw new Error("ARIFPAY_SIM_MODE must be SUCCESS or FAIL.");
if (process.env.ARIFPAY_BASE_URL && process.env.ARIFPAY_BASE_URL !== baseUrl) throw new Error("Refusing non-sandbox gateway host.");

async function post(path, body, { simMode } = {}) {
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
    "x-arifpay-key": apiKey,
    "x-arifpay-fee-source": "MERCHANT",
  };
  if (simMode) headers["x-arifpay-sim-mode"] = simMode;
  const response = await fetch(new URL(path, baseUrl), {
    method: "POST", headers, body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const raw = await response.text();
  let payload;
  try { payload = raw ? JSON.parse(raw) : {}; }
  catch {
    const diagnosticHeaders = {
      contentType: response.headers.get("content-type"),
      server: response.headers.get("server"),
      cfRay: response.headers.get("cf-ray"),
      cfMitigated: response.headers.get("cf-mitigated"),
      date: response.headers.get("date"),
    };
    const preview = raw.replace(/\\s+/g, " ").slice(0, 500);
    throw new Error("ArifPay returned non-JSON HTTP " + response.status + " " + JSON.stringify(diagnosticHeaders) + ": " + preview);
  }
  if (!response.ok || payload?.error === true) {
    const message = payload && payload.msg ? String(payload.msg) : "request failed";
    throw new Error("ArifPay HTTP " + response.status + ": " + message.slice(0, 240));
  }
  return payload;
}

const session = await post("/api/sandbox/c2b/session", {
  cancelUrl: origin + "/Cancel",
  phone: "251911000000",
  email: "sandbox@example.com",
  nonce,
  errorUrl: origin + "/Error",
  notifyUrl: "http://localhost:3000/api/sandbox/webhook-inbox",
  successUrl: origin + "/success",
  expireDate: new Date(Date.now() + 15 * 60_000).toISOString(),
  amount,
  items: [{ name: "Cloud L sandbox test", quantity: 1, price: amount, description: "Non-production simulator test" }],
  lang: "EN",
}, { simMode: "SUCCESS" });

const data = session?.data && typeof session.data === "object" ? session.data : {};
const sessionId = [data.sessionId, data.uuid, session?.sessionId]
  .find((v) => typeof v === "string" && v.length > 0);
if (!sessionId) throw new Error("Sandbox session response has no recognized session ID. Raw response: " + JSON.stringify(session));

const transfer = await post("/api/sandbox/c2b/mpesa/transfer", {
  sessionId,
  phoneNumber: mode === "SUCCESS" ? "251700000000" : "251711111111",
}, { simMode: mode === "SUCCESS" ? "SUCCESS" : undefined });

process.stdout.write(JSON.stringify({
  environment: "sandbox", mode, amount, nonce, sessionId,
  sessionResponse: session, transferResponse: transfer,
  note: "Simulator output only. Does not verify production webhook delivery or mark any Cloud L order paid.",
}, null, 2) + "\n");
