import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("private tracking response is an explicit customer-safe projection", async () => {
  const source = await readFile(new URL("../../api/orders.ts", import.meta.url), "utf8");
  const start = source.indexOf("        order: {", source.indexOf('if (action === "track")'));
  const end = source.indexOf("\n        },", start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);

  const projection = source.slice(start, end);
  assert.doesNotMatch(projection, /\.\.\.order/);
  assert.match(source, /action === "sms-preferences"/);
  assert.match(source, /action === "feedback"/);
  assert.match(source, /action === "edit"/);
  for (const field of [
    "public_reference", "created_at", "status", "fulfillment",
    "payment_method", "payment_status", "payment_destination_snapshot",
    "subtotal_etb", "delivery_fee_etb", "total_etb", "estimated_ready_at",
    "feedback", "wants_sms_updates", "wants_sms_marketing",
    "items", "events", "reorderItems", "reorderWarnings", "editable",
  ]) {
    if (field === "editable") assert.match(projection, /\beditable,/);
    else assert.match(projection, new RegExp(`\\b${field}:\\s`));
  }
  for (const privateField of [
    "customer_name", "customer_phone", "delivery_address",
    "delivery_latitude", "delivery_longitude", "delivery_notes",
    "special_instructions", "table_number",
  ]) {
    assert.doesNotMatch(projection, new RegExp(`\\b${privateField}\\b`));
  }
  const [client, screen] = await Promise.all([
    readFile(new URL("../../apps/mobile/src/api/cloudl.ts", import.meta.url), "utf8"),
    readFile(new URL("../../apps/mobile/app/tracking.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(client, /action: "sms-preferences"/);
  assert.match(client, /action: "feedback"/);
  assert.match(client, /action: "edit"/);
  assert.match(screen, /Save message preferences/);
  assert.match(screen, /Submit feedback/);
  assert.match(screen, /Edit requested items/);
  assert.match(screen, /Save changes to request/);
});
