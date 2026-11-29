// Restores a backup into an EMPTY database.
// Usage: DATABASE_URL=... npm run restore -- path/to/stocklens-....json.gz [--force]
// (A backup downloaded from Vercel Blob or written by `npm run backup`.)
import "./env.js";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { restoreAll } from "../src/lib/backup.js";
import { initSchema, close } from "../src/lib/db.js";

const file = process.argv[2];
if (!file) { console.error("Usage: npm run restore -- <backup.json.gz> [--force]"); process.exit(1); }
const raw = readFileSync(file);
const snap = JSON.parse((file.endsWith(".gz") ? gunzipSync(raw) : raw).toString("utf8"));
await initSchema();
try {
  const counts = await restoreAll(snap, { force: process.argv.includes("--force") });
  console.log("Restored:", counts);
} catch (e) {
  console.error("Restore failed:", e.message);
  process.exitCode = 1;
} finally {
  await close();
}
