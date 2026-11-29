import { randomBytes, createHash } from "node:crypto";
import { one } from "./db";

export const hashToken = (raw) => createHash("sha256").update(String(raw)).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");

/** Creates a single-use token for a user. Only the hash is stored. */
export async function createUserToken(userId, kind, ttlHours) {
  const raw = newToken();
  // Older unused tokens of the same kind stop working once a new one is issued.
  await one("UPDATE user_tokens SET used_at = now() WHERE user_id = $1 AND kind = $2 AND used_at IS NULL", [userId, kind]);
  await one(
    `INSERT INTO user_tokens (user_id, kind, token_hash, expires_at)
     VALUES ($1, $2, $3, now() + ($4 || ' hours')::interval)`,
    [userId, kind, hashToken(raw), String(ttlHours)]
  );
  return raw;
}

/** Marks a token used and returns its user_id, or null if invalid / expired / used. */
export async function consumeUserToken(raw, kind) {
  if (!raw) return null;
  const row = await one(
    `UPDATE user_tokens SET used_at = now()
      WHERE token_hash = $1 AND kind = $2 AND used_at IS NULL AND expires_at > now()
      RETURNING user_id`,
    [hashToken(raw), kind]
  );
  return row?.user_id ?? null;
}

/** Looks up a still-valid invite (does not consume it). */
export async function findInvite(raw) {
  if (!raw) return null;
  return one(
    `SELECT i.*, f.name AS firm_name FROM invites i JOIN firms f ON f.id = i.firm_id
      WHERE i.token_hash = $1 AND i.used_at IS NULL AND i.expires_at > now()`,
    [hashToken(raw)]
  );
}
