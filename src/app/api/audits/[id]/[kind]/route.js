import { pool } from "@/lib/db";
import { withUser, json, fail, ownedAudit } from "@/lib/api";
import { ITEM_KINDS, pick } from "@/lib/fields";

// POST a single row, or { rows: [...] } for bulk CSV import (one transaction).
export const POST = withUser(async (req, { params }, user) => {
  const { id, kind } = await params;
  const spec = ITEM_KINDS[kind];
  if (!spec) return fail("Unknown item type", 404);
  const audit = await ownedAudit(id, user.id);
  if (!audit) return fail("Audit not found", 404);
  if (audit.status === "final") return fail("Audit is finalised — reopen it to edit", 409);

  const body = await req.json();
  const rows = Array.isArray(body.rows) ? body.rows : [body];
  if (rows.length > 2000) return fail("Max 2000 rows per import");

  const prepared = rows.map((r, i) => {
    try {
      return pick(spec.fields, r, spec.required);
    } catch (e) {
      e.message = rows.length > 1 ? `Row ${i + 1}: ${e.message}` : e.message;
      throw e;
    }
  });

  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    const inserted = [];
    for (const { cols, vals } of prepared) {
      const ph = cols.map((_, i) => `$${i + 2}`).join(", ");
      const res = await client.query(
        `INSERT INTO ${spec.table} (audit_id, ${cols.join(", ")}) VALUES ($1, ${ph}) RETURNING *`,
        [audit.id, ...vals]
      );
      inserted.push(res.rows[0]);
    }
    await client.query("UPDATE audits SET updated_at = now() WHERE id = $1", [audit.id]);
    await client.query("COMMIT");
    return json({ rows: inserted }, 201);
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
});
