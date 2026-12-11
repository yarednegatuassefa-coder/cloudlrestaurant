import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";

const manifest = JSON.parse(
  readFileSync(new URL("../config/protected-brand-assets.json", import.meta.url), "utf8"),
);

const failures = [];
for (const asset of manifest.assets) {
  if (!existsSync(asset.path)) {
    failures.push(`Missing protected asset: ${asset.path}`);
    continue;
  }
  const actual = execFileSync("git", ["hash-object", asset.path], { encoding: "utf8" }).trim();
  if (actual !== asset.gitBlobSha) {
    failures.push(`Protected asset changed: ${asset.path} (${asset.role})`);
  }
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Protected brand assets verified: ${manifest.assets.length}`);
}
