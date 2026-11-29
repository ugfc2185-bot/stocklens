import { query, one } from "@/lib/db";
import { withUser, json, fail, requirePartner } from "@/lib/api";
import { newToken, hashToken } from "@/lib/tokens";
import { appUrl, sendInvite, mailConfigured } from "@/lib/mailer";

export const GET = withUser(async (_req, _ctx, user) => {
  const members = await query(
    `SELECT u.id, u.name, u.email, u.role, u.active, u.email_verified_at,
            (SELECT count(*)::int FROM audits a WHERE a.assigned_to = u.id AND a.status = 'draft') AS open_audits
       FROM users u WHERE u.firm_id = $1 ORDER BY u.active DESC, u.role DESC, u.name`,
    [user.firm_id]
  );
  const invites = user.role === "partner"
    ? await query(
        `SELECT id, email, role, expires_at, created_at FROM invites
          WHERE firm_id = $1 AND used_at IS NULL AND expires_at > now() ORDER BY created_at DESC`,
        [user.firm_id]
      )
    : [];
  return json({ members, invites, me: { id: user.id, role: user.role }, firm: user.firm });
});

// Create an invite link (optionally emailed).
export const POST = withUser(async (req, _ctx, user) => {
  requirePartner(user);
  const { email: rawEmail, role = "assistant" } = await req.json();
  if (!["partner", "assistant"].includes(role)) return fail("Role must be partner or assistant");
  const email = rawEmail ? String(rawEmail).trim().toLowerCase() : null;
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return fail("Enter a valid email");
  if (email && (await one("SELECT 1 FROM users WHERE email = $1", [email]))) return fail("That email already has a StockLens account");

  const raw = newToken();
  const invite = await one(
    `INSERT INTO invites (firm_id, email, role, token_hash, created_by, expires_at)
     VALUES ($1, $2, $3, $4, $5, now() + interval '7 days') RETURNING id, email, role, expires_at`,
    [user.firm_id, email, role, hashToken(raw), user.id]
  );
  const link = `${appUrl(req)}/register?invite=${raw}`;
  let delivered = false;
  if (email) ({ delivered } = await sendInvite(email, user.firm, user.name, role, link));
  return json({ invite, link, delivered, mailConfigured: mailConfigured() }, 201);
});
