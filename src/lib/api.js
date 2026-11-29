import { NextResponse } from "next/server";
import { getUser } from "./auth";
import { one } from "./db";

export const json = (data, status = 200) => NextResponse.json(data, { status });
export const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });

/** Wraps a route handler: requires login, catches errors. */
export function withUser(handler) {
  return async (req, ctx) => {
    try {
      const user = await getUser();
      if (!user) return fail("Not logged in", 401);
      return await handler(req, ctx, user);
    } catch (err) {
      if (!err.expose) console.error(err);
      return fail(err.expose ? err.message : "Server error", err.status || 500);
    }
  };
}

export const isPartner = (user) => user?.role === "partner";

export function requirePartner(user) {
  if (!isPartner(user)) throw httpError("Only a partner can do this", 403);
}

/** Loads an audit only if it belongs to the user's firm. */
export async function ownedAudit(auditId, user) {
  const id = Number(auditId);
  if (!Number.isInteger(id)) return null;
  return one("SELECT * FROM audits WHERE id = $1 AND firm_id = $2", [id, user.firm_id]);
}

export function httpError(message, status = 400) {
  const e = new Error(message);
  e.status = status;
  e.expose = true;
  return e;
}
