import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("native reservation flow uses the existing server-owned reservation action", async () => {
  const [client, screen, backend, validation] = await Promise.all([
    read("../../apps/mobile/src/api/cloudl.ts"),
    read("../../apps/mobile/app/reservation.tsx"),
    read("../../api/orders.ts"),
    read("../../lib/server/reservation-validation.mjs"),
  ]);
  assert.match(client, /action: "reservation-create"/);
  assert.match(client, /requestJson<CreateReservationResponse>\("\/api\/orders"/);
  assert.match(screen, /createReservation\(/);
  assert.match(screen, /requestedFor: requested\.toISOString\(\)/);
  assert.match(screen, /Addis Ababa time \(UTC\+3\)/);
  assert.match(screen, /setReference\(result\.reference\)/);
  assert.match(screen, /This is not a confirmed reservation/);
  assert.match(backend, /action === "reservation-create"/);
  assert.match(backend, /validateReservationRequest\(\{ partySize, requestedFor \}\)/);
  assert.match(validation, /partySize > 20/);
  assert.match(validation, /MIN_LEAD_TIME_MS/);
  assert.match(validation, /MAX_HORIZON_MS/);
  assert.match(validation, /Africa\/Addis_Ababa/);
});

test("home screen exposes the table request route in both languages", async () => {
  const home = await read("../../apps/mobile/app/index.tsx");
  assert.match(home, /router\.push\("\/reservation"\)/);
  assert.match(home, /Reserve a table/);
  assert.match(home, /ጠረጴዛ ይያዙ/);
});
