import { one } from "@/lib/db";
import { withUser, json, fail, requirePartner } from "@/lib/api";

// Change a member's role or deactivate / reactivate them.
export const PATCH = withUser(async (req, { params }, user) => {
  requirePartner(user);
  const { userId } = await params;
  const member = await one("SELECT id, role, active FROM users WHERE id = $1 AND firm_id = $2", [Number(userId), user.firm_id]);
  if (!member) return fail("Member not found", 404);
  const body = await req.json();
  const role = body.role ?? member.role;
  const active = body.active ?? member.active;
  if (!["partner", "assistant"].includes(role)) return fail("Role must be partner or assistant");
  if (member.id === user.id && (role !== "partner" || !active)) return fail("You can't demote or deactivate yourself");

  if (member.role === "partner" && (role !== "partner" || !active)) {
    const { n } = await one("SELECT count(*)::int AS n FROM users WHERE firm_id = $1 AND role = 'partner' AND active", [user.firm_id]);
    if (n <= 1) return fail("The firm needs at least one active partner");
  }
  const updated = await one(
    "UPDATE users SET role = $1, active = $2 WHERE id = $3 RETURNING id, name, email, role, active",
    [role, Boolean(active), member.id]
  );
  return json({ member: updated });
});
