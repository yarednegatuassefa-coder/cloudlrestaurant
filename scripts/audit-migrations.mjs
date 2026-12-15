#!/usr/bin/env node
/**
 * Read-only inventory of SQL migration naming and selected RLS patterns.
 *
 * This is a diagnostic aid, not a SQL parser and not proof of the live database
 * schema. It never connects to a database or modifies files.
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const migrationDir = path.join(root, "db", "migrations");

if (!fs.existsSync(migrationDir) || !fs.statSync(migrationDir).isDirectory()) {
  console.error("Migration audit: db/migrations directory not found.");
  process.exit(2);
}

const files = fs.readdirSync(migrationDir)
  .filter(name => name.endsWith(".sql"))
  .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

if (!files.length) {
  console.error("Migration audit: no SQL migration files found.");
  process.exit(2);
}

const byPrefix = new Map();
const rlsEnabled = new Map();
const policies = new Map();
const createIfNotExists = new Map();

for (const name of files) {
  const match = name.match(/^(\d+)_/);
  if (!match) {
    console.warn(`WARN: migration filename has no numeric prefix: ${name}`);
  } else {
    const prefix = match[1];
    if (!byPrefix.has(prefix)) byPrefix.set(prefix, []);
    byPrefix.get(prefix).push(name);
  }

  const sql = fs.readFileSync(path.join(migrationDir, name), "utf8");
  const normalized = sql.replace(/--[^\n]*/g, " ");

  for (const match of normalized.matchAll(/\\bALTER\\s+TABLE\\s+(?:IF\\s+EXISTS\\s+)?(?:(?:"?([\\w]+)"?)\\s*\\.\\s*)?"?([\\w]+)"?\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY\\b/gi)) {
    const table = match[2].toLowerCase();
    if (!rlsEnabled.has(table)) rlsEnabled.set(table, []);
    rlsEnabled.get(table).push(name);
  }

  for (const match of normalized.matchAll(/\\bCREATE\\s+POLICY\\s+(?:"?([\\w]+)"?)\\s+ON\\s+(?:(?:"?([\\w]+)"?)\\s*\\.\\s*)?"?([\\w]+)"?/gi)) {
    const table = match[3].toLowerCase();
    policies.set(table, (policies.get(table) ?? 0) + 1);
  }

  for (const match of normalized.matchAll(/\\bCREATE\\s+TABLE\\s+IF\\s+NOT\\s+EXISTS\\s+(?:(?:"?([\\w]+)"?)\\s*\\.\\s*)?"?([\\w]+)"?/gi)) {
    const table = match[2].toLowerCase();
    if (!createIfNotExists.has(table)) createIfNotExists.set(table, []);
    createIfNotExists.get(table).push(name);
  }
}

console.log(`Migration inventory: ${files.length} SQL files`);
console.log("\nFiles:");
for (const name of files) console.log(`  ${name}`);

const duplicatePrefixes = [...byPrefix.entries()].filter(([, names]) => names.length > 1);
console.log(`\nDuplicate numeric prefixes: ${duplicatePrefixes.length}`);
for (const [prefix, names] of duplicatePrefixes) {
  console.warn(`  WARN ${prefix}: ${names.join(", ")}`);
}

const rlsWithoutPolicy = [...rlsEnabled.entries()].filter(([table]) => !policies.has(table));
console.log(`\nTables with RLS enabled but no CREATE POLICY found in migration text: ${rlsWithoutPolicy.length}`);
for (const [table, names] of rlsWithoutPolicy) {
  console.warn(`  REVIEW ${table}: RLS enabled in ${names.join(", ")}; no policy declaration found in scanned migrations`);
}

const repeatedConditionalCreates = [...createIfNotExists.entries()].filter(([, names]) => names.length > 1);
console.log(`\nTables with multiple CREATE TABLE IF NOT EXISTS declarations: ${repeatedConditionalCreates.length}`);
for (const [table, names] of repeatedConditionalCreates) {
  console.warn(`  REVIEW ${table}: ${names.join(", ")}`);
}

console.log("\nNOTE: This is a lexical inventory only. It does not resolve SQL execution order, conditional branches, schema-qualified aliases, dynamically generated SQL, or the live database migration history.");
console.log("NOTE: Findings are advisory and intentionally do not fail the process. Resolve the actual database state before renumbering, editing, or replaying migrations.");
