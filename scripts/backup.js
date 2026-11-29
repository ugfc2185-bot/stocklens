// Writes a full backup to a local file. Usage: npm run backup  (uses DATABASE_URL or the local .data database)
import "./env.js";
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { dumpAll } from "../src/lib/backup.js";
import { close } from "../src/lib/db.js";

const snap = await dumpAll();
const file = process.argv[2] || `stocklens-backup-${snap.created_at.slice(0, 10)}.json.gz`;
writeFileSync(file, gzipSync(Buffer.from(JSON.stringify(snap))));
await close();
console.log(`Backup written to ${file} (${Object.entries(snap.tables).map(([t, r]) => `${t}: ${r.length}`).join(", ")})`);
