import { one } from "@/lib/db";
import { withUser, json, fail, requirePartner } from "@/lib/api";

// Revoke a pending invite.
export const DELETE = withUser(async (_req, { params }, user) => {
  requirePartner(user);
  const { inviteId } = await params;
  const row = await one(
    "UPDATE invites SET used_at = now(), expires_at = now() WHERE id = $1 AND firm_id = $2 AND used_at IS NULL RETURNING id",
    [Number(inviteId), user.firm_id]
  );
  if (!row) return fail("Invite not found", 404);
  return json({ ok: true });
});
