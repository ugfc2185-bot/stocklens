import { withUser, json } from "@/lib/api";
import { createUserToken } from "@/lib/tokens";
import { appUrl, sendVerification, mailConfigured, isHosted } from "@/lib/mailer";

// Resend the verification email to the logged-in user.
export const POST = withUser(async (req, _ctx, user) => {
  if (user.email_verified_at) return json({ ok: true, already: true });
  const token = await createUserToken(user.id, "verify", 48);
  await sendVerification(user, `${appUrl(req)}/verify-email?token=${token}`);
  return json({ ok: true, mailConfigured: mailConfigured(), hosted: isHosted() });
});
