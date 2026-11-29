import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { one } from "./db";

const COOKIE = "stocklens_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

let cached;
/** Session signing key: AUTH_SECRET if set, else a random key generated once and stored
    (in .data/ for local use, or in the database when hosted). */
async function secret() {
  if (cached) return cached;
  let s = process.env.AUTH_SECRET;
  if (!s && !process.env.DATABASE_URL) {
    const file = path.join(process.cwd(), ".data", "auth-secret");
    if (!existsSync(file)) {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, randomBytes(32).toString("hex"));
    }
    s = readFileSync(file, "utf8").trim();
  }
  if (!s) {
    await one("INSERT INTO app_secrets (key, value) VALUES ('auth', $1) ON CONFLICT (key) DO NOTHING", [randomBytes(32).toString("hex")]);
    s = (await one("SELECT value FROM app_secrets WHERE key = 'auth'")).value;
  }
  if (s.length < 32) throw new Error("AUTH_SECRET must be at least 32 characters");
  cached = new TextEncoder().encode(s);
  return cached;
}

export async function createSession(userId) {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(await secret());
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function getUser() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, await secret());
    return await one(
      `SELECT u.id, u.name, u.email, u.role, u.firm_id, u.email_verified_at, f.name AS firm
         FROM users u JOIN firms f ON f.id = u.firm_id
        WHERE u.id = $1 AND u.active`,
      [payload.uid]
    );
  } catch {
    return null;
  }
}
