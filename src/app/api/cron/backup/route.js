import { gzipSync } from "node:zlib";
import { put, list, del } from "@vercel/blob";
import { dumpAll } from "@/lib/backup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const KEEP = 14; // daily backups kept

// Called once a day by Vercel Cron (see vercel.json). Writes a private, gzipped snapshot to Vercel Blob.
export async function GET(req) {
  const auth = req.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  const fromCron = secret ? auth === `Bearer ${secret}` : (req.headers.get("user-agent") || "").startsWith("vercel-cron");
  if (!fromCron) return Response.json({ error: "Forbidden" }, { status: 403 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return Response.json({ error: "Blob storage is not connected" }, { status: 503 });

  const snapshot = await dumpAll();
  const body = gzipSync(Buffer.from(JSON.stringify(snapshot)));
  const name = `backups/stocklens-${snapshot.created_at.replace(/[:.]/g, "-")}.json.gz`;
  await put(name, body, { access: "private", contentType: "application/gzip", addRandomSuffix: false });

  // Retention: keep the newest KEEP backups
  const { blobs } = await list({ prefix: "backups/" });
  const old = blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt)).slice(KEEP);
  if (old.length) await del(old.map((b) => b.url));

  const counts = Object.fromEntries(Object.entries(snapshot.tables).map(([t, rows]) => [t, rows.length]));
  return Response.json({ ok: true, saved: name, bytes: body.length, deleted: old.length, counts });
}
