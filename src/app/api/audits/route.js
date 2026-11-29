import { query, one } from "@/lib/db";
import { withUser, json } from "@/lib/api";
import { AUDIT_FIELDS, pick } from "@/lib/fields";
import { guessFormat } from "@/lib/formats";

export const GET = withUser(async (_req, _ctx, user) => {
  const audits = await query(
    `SELECT a.id, a.borrower_name, a.bank_name, a.branch, a.inspection_date, a.sanctioned_limit, a.outstanding,
            a.status, a.updated_at, a.assigned_to, u.name AS assigned_name
       FROM audits a LEFT JOIN users u ON u.id = a.assigned_to
      WHERE a.firm_id = $1 ORDER BY a.updated_at DESC`,
    [user.firm_id]
  );
  return json({ audits });
});

export const POST = withUser(async (req, _ctx, user) => {
  const body = await req.json();
  delete body.status; // new audits always start as draft
  if (!body.report_format) body.report_format = guessFormat(body.bank_name);
  const { cols, vals } = pick(AUDIT_FIELDS, body, ["borrower_name", "bank_name"]);
  if (cols.includes("assigned_to")) {
    const ok = await one("SELECT 1 FROM users WHERE id = $1 AND firm_id = $2 AND active", [vals[cols.indexOf("assigned_to")], user.firm_id]);
    if (!ok) return json({ error: "Assignee is not in your firm" }, 400);
  } else {
    cols.push("assigned_to");
    vals.push(user.id);
  }
  if (!cols.includes("auditor_name")) {
    cols.push("auditor_name");
    vals.push(user.firm || user.name);
  }
  const placeholders = cols.map((_, i) => `$${i + 3}`).join(", ");
  const audit = await one(
    `INSERT INTO audits (user_id, firm_id, ${cols.join(", ")}) VALUES ($1, $2, ${placeholders}) RETURNING *`,
    [user.id, user.firm_id, ...vals]
  );
  return json({ audit }, 201);
});
