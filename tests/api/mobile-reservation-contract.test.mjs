import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("native reservation flow uses the existing server-owned reservation action", async () => {
  const [client, screen, backend, validation, i18n] = await Promise.all([
    read("../../apps/mobile/src/api/cloudl.ts"),
    read("../../apps/mobile/app/reservation.tsx"),
    read("../../api/orders.ts"),
    read("../../lib/server/reservation-validation.mjs"),
    read("../../apps/mobile/src/i18n.ts"),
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
  assert.match(screen, /localizedMessage\(cause\.message, languageRef\.current\)/);
  assert.match(screen, /import \{ localizedMessage, useCustomerLanguage \}/);
  assert.match(screen, /useRef\(language\)/);
  for (const message of [
    "Enter your name and an Ethiopian mobile number, such as +251 9… .",
    "Choose a valid reservation date and time.",
    "Choose a party size between 1 and 20 guests.",
    "Reservations must be requested at least 30 minutes ahead and no more than 60 days in advance.",
    "Cloud L accepts table requests between 7:00 a.m. and 9:00 p.m. Addis Ababa time.",
  ]) {
    assert.ok(i18n.includes(JSON.stringify(message)), `missing translation key: ${message}`);
  }
});

test("home screen exposes the table request route in both languages", async () => {
  const home = await read("../../apps/mobile/app/index.tsx");
  assert.match(home, /router\.push\("\/reservation"\)/);
  assert.match(home, /Reserve a table/);
  assert.match(home, /ጠረጴዛ ይያዙ/);
});


test("reservation form accepts valid Ethiopian phone numbers and strict Addis Ababa date/time input", async () => {
  const screen = await read("../../apps/mobile/app/reservation.tsx");
  const normalizerLiteral = screen.match(/phone\.replace\((\/.*?\/g),/)?.[1];
  const phonePattern = screen.match(/if \(!\/(.*?)\/\.test\(normalizedPhone\)/)?.[1];
  const datePattern = screen.match(/if \(!\/(.*?)\/\.test\(date\)/)?.[1];
  const timePattern = screen.match(/\|\| !\/(.*?)\/\.test\(time\)/)?.[1];

  assert.ok(normalizerLiteral, "phone normalization regex must remain discoverable");
  assert.ok(phonePattern, "phone validation regex must remain discoverable");
  assert.ok(datePattern, "date validation regex must remain discoverable");
  assert.ok(timePattern, "time validation regex must remain discoverable");

  const normalizerBody = normalizerLiteral.slice(1, normalizerLiteral.lastIndexOf("/"));
  const normalizerFlags = normalizerLiteral.slice(normalizerLiteral.lastIndexOf("/") + 1);
  const normalize = (value) => value.replace(new RegExp(normalizerBody, normalizerFlags), "");
  const phone = new RegExp(phonePattern);
  const date = new RegExp(datePattern);
  const time = new RegExp(timePattern);

  for (const value of ["0912345678", "912345678", "+251912345678", "251912345678"]) {
    assert.equal(phone.test(normalize(value)), true, value);
  }
  for (const value of ["091234567", "+251812345678", "abc", "9123456789"]) {
    assert.equal(phone.test(normalize(value)), false, value);
  }
  assert.equal(date.test("2026-12-17"), true);
  assert.equal(date.test("17-12-2026"), false);
  assert.equal(time.test("07:00"), true);
  assert.equal(time.test("21:00"), true);
  assert.equal(time.test("24:00"), false);
  assert.equal(time.test("7:00"), false);
});
