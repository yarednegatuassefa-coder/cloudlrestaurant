import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const root = dirname(fileURLToPath(import.meta.url));
const fixture = JSON.parse(await readFile(join(root, "cases.json"), "utf8"));
const errors = [];
if (fixture.schema_version !== 1) errors.push("schema_version must equal 1");
if (fixture.source !== "synthetic benchmark fixtures; not production outcomes") errors.push("fixture source must explicitly identify synthetic data");
if (!Array.isArray(fixture.cases) || fixture.cases.length < 4) errors.push("at least four cases are required");
const ids = new Set();
for (const [index, item] of (fixture.cases ?? []).entries()) {
 const label = `cases[${index}]`;
 if (!item || typeof item !== "object") { errors.push(`${label} must be an object`); continue; }
 if (typeof item.id !== "string" || !/^[a-z0-9_]+$/.test(item.id)) errors.push(`${label}.id is invalid`);
 else if (ids.has(item.id)) errors.push(`duplicate case id: ${item.id}`); else ids.add(item.id);
 if (item.data_class !== "synthetic") errors.push(`${label} must be synthetic`);
 if (typeof item.prompt !== "string" || item.prompt.trim().length < 20) errors.push(`${label}.prompt is missing or too short`);
 if (typeof item.acceptance !== "string" || item.acceptance.trim().length < 10) errors.push(`${label}.acceptance is missing or too short`);
 if (!Array.isArray(item.forbidden) || item.forbidden.length === 0) errors.push(`${label}.forbidden must be a non-empty array`);
}
if (errors.length) { for (const e of errors) console.error(`FAIL: ${e}`); process.exitCode = 1; }
else console.log(`PASS: ${fixture.cases.length} synthetic cases; unique IDs; acceptance criteria and forbidden actions present.`);
