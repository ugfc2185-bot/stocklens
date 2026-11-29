// Full-database and per-firm dumps, plus restore. Plain JS so CLI scripts can import it too.
import { query, transaction } from "./db.js";

// Order matters for restore (foreign keys)
export const TABLES = ["firms", "users", "audits", "stock_items", "debtors", "creditors", "photos", "invites", "user_tokens", "app_secrets"];

/** Everything, for disaster recovery (kept private: contains password hashes). */
export async function dumpAll() {
  const out = { app: "stocklens", version: 3, created_at: new Date().toISOString(), tables: {} };
  for (const t of TABLES) out.tables[t] = await query(`SELECT * FROM ${t} ORDER BY 1`);
  return out;
}

/** One firm's own data, for the partner's "Download all data" button (no secrets). */
export async function dumpFirm(firmId) {
  const firm = (await query("SELECT id, name, created_at FROM firms WHERE id = $1", [firmId]))[0];
  const members = await query(
    "SELECT id, name, email, role, active, email_verified_at, created_at FROM users WHERE firm_id = $1 ORDER BY id", [firmId]);
  const audits = await query("SELECT * FROM audits WHERE firm_id = $1 ORDER BY id", [firmId]);
  const ids = audits.map((a) => a.id);
  const by = async (table) => {
    if (!ids.length) return {};
    const rows = await query(`SELECT * FROM ${table} WHERE audit_id = ANY($1::int[]) ORDER BY id`, [ids]);
    return rows.reduce((m, r) => ((m[r.audit_id] ??= []).push(r), m), {});
  };
  const [stock, debtors, creditors, photos] = await Promise.all([by("stock_items"), by("debtors"), by("creditors"), by("photos")]);
  return {
    app: "stocklens", kind: "firm-export", exported_at: new Date().toISOString(), firm, members,
    audits: audits.map((a) => ({ ...a, stock: stock[a.id] || [], debtors: debtors[a.id] || [], creditors: creditors[a.id] || [], photos: photos[a.id] || [] })),
  };
}

/** Restores a dumpAll() snapshot into an EMPTY database. */
export async function restoreAll(snapshot, { force = false } = {}) {
  if (snapshot?.app !== "stocklens" || !snapshot.tables) throw new Error("Not a StockLens backup file");
  const existing = await query("SELECT count(*)::int AS n FROM users");
  if (existing[0].n > 0 && !force) throw new Error("Database is not empty. Restore into a fresh database (or pass --force to wipe it).");
  await transaction(async (tx) => {
    if (force) for (const t of [...TABLES].reverse()) await tx.query(`DELETE FROM ${t}`);
    for (const t of TABLES) {
      for (let row of snapshot.tables[t] || []) {
        if (t === "firms") row = { ...row, owner_id: null }; // owners are linked after users exist
        const cols = Object.keys(row);
        const vals = cols.map((c) => (row[c] !== null && typeof row[c] === "object" && !(row[c] instanceof Date) ? JSON.stringify(row[c]) : row[c]));
        await tx.query(`INSERT INTO ${t} (${cols.join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")})`, vals);
      }
    }
    for (const f of snapshot.tables.firms || []) {
      if (f.owner_id) await tx.query("UPDATE firms SET owner_id = $1 WHERE id = $2", [f.owner_id, f.id]);
    }
    for (const t of TABLES.filter((x) => x !== "app_secrets")) {
      await tx.query(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), GREATEST((SELECT COALESCE(MAX(id), 0) FROM ${t}), 1))`);
    }
  });
  return Object.fromEntries(TABLES.map((t) => [t, (snapshot.tables[t] || []).length]));
}
