import bcrypt from "bcryptjs";
import { one, transaction } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { json, fail } from "@/lib/api";
import { findInvite, createUserToken } from "@/lib/tokens";
import { appUrl, sendVerification, mailConfigured } from "@/lib/mailer";

export async function POST(req) {
  try {
    const { name, email: rawEmail, password, firm, invite: inviteToken, accept } = await req.json();
    if (!(accept === true || accept === "on" || accept === "true")) return fail("Please accept the Terms of Use and Privacy Policy");
    const email = String(rawEmail || "").trim().toLowerCase();
    if (!name?.trim() || !email || !password) return fail("Name, email and password are required");
    if (password.length < 8) return fail("Password must be at least 8 characters");
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Enter a valid email");

    const exists = await one("SELECT id FROM users WHERE email = $1", [email]);
    if (exists) return fail("An account with this email already exists", 409);

    let invite = null;
    if (inviteToken) {
      invite = await findInvite(inviteToken);
      if (!invite) return fail("This invite link is invalid or has expired. Ask your partner for a new one.", 410);
      if (invite.email && invite.email.toLowerCase() !== email) return fail(`This invite is for ${invite.email}`, 403);
    }

    const hash = await bcrypt.hash(password, 10);
    const user = await transaction(async (tx) => {
      let firmId, role, firmName;
      if (invite) {
        const used = await tx.query("UPDATE invites SET used_at = now() WHERE id = $1 AND used_at IS NULL RETURNING id", [invite.id]);
        if (!used.length) throw Object.assign(new Error("This invite has already been used"), { expose: true, status: 410 });
        firmId = invite.firm_id;
        role = invite.role;
        firmName = invite.firm_name;
      } else {
        firmName = firm?.trim() || `${name.trim()} (firm)`;
        [{ id: firmId }] = await tx.query("INSERT INTO firms (name) VALUES ($1) RETURNING id", [firmName]);
        role = "partner";
      }
      const [u] = await tx.query(
        `INSERT INTO users (name, email, password_hash, firm, firm_id, role, terms_accepted_at)
         VALUES ($1, $2, $3, $4, $5, $6, now()) RETURNING id, name, email, role`,
        [name.trim(), email, hash, firmName, firmId, role]
      );
      if (!invite) await tx.query("UPDATE firms SET owner_id = $1 WHERE id = $2", [u.id, firmId]);
      return u;
    });

    const token = await createUserToken(user.id, "verify", 48);
    await sendVerification(user, `${appUrl(req)}/verify-email?token=${token}`);
    await createSession(user.id);
    return json({ user, mailConfigured: mailConfigured() }, 201);
  } catch (err) {
    if (err.expose) return fail(err.message, err.status);
    console.error(err);
    return fail("Could not register", 500);
  }
}
