import bcrypt from "bcryptjs";
import { one } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { json, fail } from "@/lib/api";

export async function POST(req) {
  try {
    const { name, email, password, firm } = await req.json();
    if (!name?.trim() || !email?.trim() || !password) return fail("Name, email and password are required");
    if (password.length < 8) return fail("Password must be at least 8 characters");
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Enter a valid email");

    const exists = await one("SELECT id FROM users WHERE email = $1", [email.trim().toLowerCase()]);
    if (exists) return fail("An account with this email already exists", 409);

    const hash = await bcrypt.hash(password, 10);
    const user = await one(
      "INSERT INTO users (name, email, password_hash, firm) VALUES ($1, $2, $3, $4) RETURNING id, name, email, firm",
      [name.trim(), email.trim().toLowerCase(), hash, firm?.trim() || null]
    );
    await createSession(user.id);
    return json({ user }, 201);
  } catch (err) {
    console.error(err);
    return fail("Could not register", 500);
  }
}
