import bcrypt from "bcryptjs";
import { one } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { json, fail } from "@/lib/api";
import { consumeUserToken } from "@/lib/tokens";

export async function POST(req) {
  try {
    const { token, password } = await req.json();
    if (!password || password.length < 8) return fail("Password must be at least 8 characters");
    const userId = await consumeUserToken(token, "reset");
    if (!userId) return fail("This reset link is invalid or has expired. Request a new one.", 410);
    // Resetting via the emailed link also proves the user owns the email address.
    await one(
      "UPDATE users SET password_hash = $1, email_verified_at = COALESCE(email_verified_at, now()) WHERE id = $2",
      [await bcrypt.hash(password, 10), userId]
    );
    await createSession(userId);
    return json({ ok: true });
  } catch (err) {
    console.error(err);
    return fail("Could not reset password", 500);
  }
}
