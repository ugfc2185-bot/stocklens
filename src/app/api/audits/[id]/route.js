import { query, one } from "@/lib/db";
import { loadAuditBundle } from "@/lib/bundle";
import { withUser, json, fail, ownedAudit, requirePartner } from "@/lib/api";
import { AUDIT_FIELDS, pick } from "@/lib/fields";

export const GET = withUser(async (_req, { params }, user) => {
  const { id } = await params;
  const audit = await ownedAudit(id, user);
  if (!audit) return fail("Audit not found", 404);
  const members = await query("SELECT id, name, role FROM users WHERE firm_id = $1 AND active ORDER BY name", [user.firm_id]);
  return json({ audit, members, me: { id: user.id, role: user.role }, ...(await loadAuditBundle(audit.id)) });
});

export const PATCH = withUser(async (req, { params }, user) => {
  const { id } = await params;
  const audit = await ownedAudit(id, user);
  if (!audit) return fail("Audit not found", 404);
  const body = await req.json();
  const { cols, vals } = pick(AUDIT_FIELDS, body);
  if (!cols.length) return json({ audit });

  const v = (k) => vals[cols.indexOf(k)];
  const changesStatus = cols.includes("status") && v("status") !== audit.status;
  const changesOther = cols.some((c) => c !== "status");

  if (changesStatus || cols.includes("assigned_to") && v("assigned_to") !== audit.assigned_to) requirePartner(user);
  if (audit.status === "final" && changesOther && !(changesStatus && v("status") === "draft")) {
    return fail("Audit is finalised — reopen it to edit", 409);
  }
  if (cols.includes("borrower_name") && !v("borrower_name")) return fail("borrower_name is required");
  if (cols.includes("bank_name") && !v("bank_name")) return fail("bank_name is required");
  if (cols.includes("assigned_to")) {
    const ok = await one("SELECT 1 FROM users WHERE id = $1 AND firm_id = $2 AND active", [v("assigned_to"), user.firm_id]);
    if (!ok) return fail("Assignee is not in your firm");
  }
  if (changesStatus) {
    cols.push("finalised_by", "finalised_at");
    vals.push(v("status") === "final" ? user.id : null, v("status") === "final" ? new Date().toISOString() : null);
  }
  const set = cols.map((c, i) => `${c} = $${i + 2}`).join(", ");
  const updated = await one(`UPDATE audits SET ${set}, updated_at = now() WHERE id = $1 RETURNING *`, [audit.id, ...vals]);
  return json({ audit: updated });
});

export const DELETE = withUser(async (_req, { params }, user) => {
  requirePartner(user);
  const { id } = await params;
  const audit = await ownedAudit(id, user);
  if (!audit) return fail("Audit not found", 404);
  await query("DELETE FROM audits WHERE id = $1", [audit.id]);
  return json({ ok: true });
});
