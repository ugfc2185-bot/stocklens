import { query, one } from "@/lib/db";
import { loadAuditBundle } from "@/lib/bundle";
import { withUser, json, fail, ownedAudit } from "@/lib/api";
import { AUDIT_FIELDS, pick } from "@/lib/fields";

export const GET = withUser(async (_req, { params }, user) => {
  const { id } = await params;
  const audit = await ownedAudit(id, user.id);
  if (!audit) return fail("Audit not found", 404);
  return json({ audit, ...(await loadAuditBundle(audit.id)) });
});

export const PATCH = withUser(async (req, { params }, user) => {
  const { id } = await params;
  const audit = await ownedAudit(id, user.id);
  if (!audit) return fail("Audit not found", 404);
  const { cols, vals } = pick(AUDIT_FIELDS, await req.json());
  if (!cols.length) return json({ audit });
  if (cols.includes("borrower_name") && !vals[cols.indexOf("borrower_name")]) return fail("borrower_name is required");
  if (cols.includes("bank_name") && !vals[cols.indexOf("bank_name")]) return fail("bank_name is required");
  const set = cols.map((c, i) => `${c} = $${i + 2}`).join(", ");
  const updated = await one(`UPDATE audits SET ${set}, updated_at = now() WHERE id = $1 RETURNING *`, [audit.id, ...vals]);
  return json({ audit: updated });
});

export const DELETE = withUser(async (_req, { params }, user) => {
  const { id } = await params;
  const audit = await ownedAudit(id, user.id);
  if (!audit) return fail("Audit not found", 404);
  await query("DELETE FROM audits WHERE id = $1", [audit.id]);
  return json({ ok: true });
});
