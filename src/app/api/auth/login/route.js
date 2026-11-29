import bcrypt from "bcryptjs";
import { one } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { json, fail } from "@/lib/api";

export async function POST(req) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) return fail("Email and password are required");
    const user = await one("SELECT * FROM users WHERE email = $1 AND active", [String(email).trim().toLowerCase()]);
    // Same message for unknown email and wrong password, so emails can't be probed.
    if (!user || !(await bcrypt.compare(password, user.password_hash))) return fail("Wrong email or password", 401);
    await createSession(user.id);
    return json({ user: { id: user.id, name: user.name, email: user.email, firm: user.firm } });
  } catch (err) {
    console.error(err);
    return fail("Could not log in", 500);
  }
}
