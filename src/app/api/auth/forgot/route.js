import { one } from "@/lib/db";
import { json, fail } from "@/lib/api";
import { createUserToken } from "@/lib/tokens";
import { appUrl, sendReset, mailConfigured, isHosted } from "@/lib/mailer";

// Always answers the same way, so it can't be used to find out which emails have accounts.
export async function POST(req) {
  try {
    const { email } = await req.json();
    const user = await one("SELECT id, name, email FROM users WHERE email = $1 AND active", [String(email || "").trim().toLowerCase()]);
    if (user) {
      const token = await createUserToken(user.id, "reset", 1);
      await sendReset(user, `${appUrl(req)}/reset-password?token=${token}`);
    }
    return json({ ok: true, mailConfigured: mailConfigured(), hosted: isHosted() });
  } catch (err) {
    console.error(err);
    return fail("Could not send reset email", 500);
  }
}
