import { one } from "@/lib/db";
import { withUser, json, fail, requirePartner } from "@/lib/api";
import { createUserToken } from "@/lib/tokens";
import { appUrl } from "@/lib/mailer";

// A partner creates a one-time password reset link for a teammate (valid 24 hours).
// Works without email: the partner shares the link directly (e.g. WhatsApp).
export const POST = withUser(async (req, { params }, user) => {
  requirePartner(user);
  const { userId } = await params;
  const member = await one("SELECT id, name FROM users WHERE id = $1 AND firm_id = $2 AND active", [Number(userId), user.firm_id]);
  if (!member) return fail("Member not found", 404);
  if (member.id === user.id) return fail("Use 'Forgot password' on the login page for your own account");
  const token = await createUserToken(member.id, "reset", 24);
  return json({ link: `${appUrl(req)}/reset-password?token=${token}`, name: member.name });
});
