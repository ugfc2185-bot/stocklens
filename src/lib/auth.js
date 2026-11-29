import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { one } from "./db";

const COOKIE = "stocklens_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function secret() {
  let s = process.env.AUTH_SECRET;
  if (!s && (process.env.NODE_ENV !== "production" || !process.env.DATABASE_URL)) {
    // Local use: create a random secret once and keep it in .data/
    const file = path.join(process.cwd(), ".data", "auth-secret");
    if (!existsSync(file)) {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, randomBytes(32).toString("hex"));
    }
    s = readFileSync(file, "utf8").trim();
  }
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set (32+ chars)");
  return new TextEncoder().encode(s);
}

export async function createSession(userId) {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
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
    const { payload } = await jwtVerify(token, secret());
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
