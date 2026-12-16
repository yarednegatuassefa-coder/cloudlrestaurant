import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("staff agent tool gateway is authenticated and exposes only an explicit read-only allowlist", async () => {
  const gateway = await read("../../api/admin/agent-tools.ts");
  assert.match(gateway, /if \(!validSession\(req\)\)/);
  assert.match(gateway, /const toolLoaders: Record<string/);
  assert.match(gateway, /const loadTool = toolLoaders\[toolName\]/);
  assert.match(gateway, /if \(!loadTool\)/);
  assert.match(gateway, /customerDataReturned: false/);
  assert.match(gateway, /readOnly: true/);
  assert.match(gateway, /humanApprovalRequiredForWrites: true/);
  for (const tool of [
    "menu.unavailable_items",
    "orders.queue_summary",
    "reservations.upcoming_summary",
    "delivery.coverage_summary",
  ]) {
    assert.ok(gateway.includes(tool), `missing allowlisted tool: ${tool}`);
  }
  assert.doesNotMatch(gateway, /body\?\.args|eval\(|new Function|OPENAI_API_KEY|ANTHROPIC_API_KEY/);
});

test("order queue tool returns bounded status/fulfillment aggregates only", async () => {
  const source = await read("../../harness/servers/orders/queue-summary.ts");
  assert.match(source, /COUNT\(\*\)::int AS count/);
  assert.match(source, /GROUP BY status, fulfillment/);
  assert.match(source, /interval '14 days'/);
  assert.match(source, /LIMIT 100/);
  assert.match(source, /totalOrders/);
  assert.match(source, /truncated:/);
  for (const field of ["customer_name", "customer_phone", "delivery_address", "tracking_token", "payment_reference", "special_instructions"]) {
    assert.doesNotMatch(source, new RegExp(field));
  }
});

test("upcoming reservation tool returns bounded status counts without guest details", async () => {
  const source = await read("../../harness/servers/reservations/upcoming-summary.ts");
  assert.match(source, /COUNT\(\*\)::int AS count/);
  assert.match(source, /GROUP BY status/);
  assert.match(source, /interval '30 days'/);
  assert.match(source, /LIMIT 20/);
  assert.match(source, /totalReservations/);
  assert.match(source, /truncated:/);
  for (const field of ["customer_name", "customer_phone", "notes", "staff_notes", "table_label"]) {
    assert.doesNotMatch(source, new RegExp(field));
  }
});

test("delivery coverage tool reports pin-selection counts without returning addresses or coordinates", async () => {
  const source = await read("../../harness/servers/delivery/coverage-summary.ts");
  assert.match(source, /fulfillment = 'delivery'/);
  assert.match(source, /location_method/);
  assert.match(source, /pin_selected/);
  assert.match(source, /written_address_only/);
  assert.match(source, /COUNT\(\*\)::int AS count/);
  assert.match(source, /LIMIT 100/);
  assert.match(source, /totalDeliveryOrders/);
  assert.doesNotMatch(source, /SELECT\s+delivery_latitude|SELECT\s+delivery_longitude/);
  for (const field of ["customer_name", "customer_phone", "delivery_address", "delivery_landmark", "tracking_token", "payment_reference"]) {
    assert.doesNotMatch(source, new RegExp(field));
  }
});
