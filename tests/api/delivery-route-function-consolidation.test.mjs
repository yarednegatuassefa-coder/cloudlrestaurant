import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("delivery routing and route analytics share one Vercel function", async () => {
  const [route, config] = await Promise.all([
    read("../../api/admin/delivery-route.ts"),
    read("../../vercel.json"),
  ]);
  const vercel = JSON.parse(config);
  assert.match(route, /req\.method === "GET" && mode === "analytics"/);
  assert.match(route, /async function handleRouteAnalytics/);
  assert.match(route, /if \(req\.method !== "POST"\)/);
  assert.equal(vercel.rewrites?.some((rule) =>
    rule.source === "/api/admin/delivery-route-analytics"
    && rule.destination === "/api/admin/delivery-route?mode=analytics"
  ), true);
  await assert.rejects(
    access(new URL("../../api/admin/delivery-route-analytics.ts", import.meta.url)),
    { code: "ENOENT" },
  );
});
