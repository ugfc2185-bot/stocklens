import { query, one } from "@/lib/db";
import { withUser, json } from "@/lib/api";
import { AUDIT_FIELDS, pick } from "@/lib/fields";

export const GET = withUser(async (_req, _ctx, user) => {
  const audits = await query(
    `SELECT id, borrower_name, bank_name, branch, inspection_date, sanctioned_limit, outstanding, status, updated_at
       FROM audits WHERE user_id = $1 ORDER BY updated_at DESC`,
    [user.id]
  );
  return json({ audits });
});

export const POST = withUser(async (req, _ctx, user) => {
  const body = await req.json();
  const { cols, vals } = pick(AUDIT_FIELDS, body, ["borrower_name", "bank_name"]);
  if (!cols.includes("auditor_name")) {
    cols.push("auditor_name");
    vals.push(user.name);
  }
  const placeholders = cols.map((_, i) => `$${i + 2}`).join(", ");
  const audit = await one(
    `INSERT INTO audits (user_id, ${cols.join(", ")}) VALUES ($1, ${placeholders}) RETURNING *`,
    [user.id, ...vals]
  );
  return json({ audit }, 201);
});
