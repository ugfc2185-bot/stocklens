import { one } from "@/lib/db";
import { withUser, json, fail, ownedAudit } from "@/lib/api";
import { ITEM_KINDS, pick } from "@/lib/fields";

async function resolve(params, user) {
  const { id, kind, itemId } = await params;
  const spec = ITEM_KINDS[kind];
  if (!spec) return { error: fail("Unknown item type", 404) };
  const audit = await ownedAudit(id, user.id);
  if (!audit) return { error: fail("Audit not found", 404) };
  if (audit.status === "final") return { error: fail("Audit is finalised — reopen it to edit", 409) };
  const iid = Number(itemId);
  if (!Number.isInteger(iid)) return { error: fail("Bad item id") };
  return { spec, audit, iid };
}

export const PATCH = withUser(async (req, { params }, user) => {
  const { spec, audit, iid, error } = await resolve(params, user);
  if (error) return error;
  const { cols, vals } = pick(spec.fields, await req.json());
  if (!cols.length) return fail("Nothing to update");
  for (const r of spec.required) {
    if (cols.includes(r) && !vals[cols.indexOf(r)]) return fail(`${r} is required`);
  }
  const set = cols.map((c, i) => `${c} = $${i + 3}`).join(", ");
  const row = await one(`UPDATE ${spec.table} SET ${set} WHERE id = $1 AND audit_id = $2 RETURNING *`, [iid, audit.id, ...vals]);
  if (!row) return fail("Item not found", 404);
  await one("UPDATE audits SET updated_at = now() WHERE id = $1", [audit.id]);
  return json({ row });
});

export const DELETE = withUser(async (_req, { params }, user) => {
  const { spec, audit, iid, error } = await resolve(params, user);
  if (error) return error;
  const row = await one(`DELETE FROM ${spec.table} WHERE id = $1 AND audit_id = $2 RETURNING id`, [iid, audit.id]);
  if (!row) return fail("Item not found", 404);
  await one("UPDATE audits SET updated_at = now() WHERE id = $1", [audit.id]);
  return json({ ok: true });
});
