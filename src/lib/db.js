// Database layer.
// - DATABASE_URL set  → real PostgreSQL (Neon / local Postgres) via `pg`
// - DATABASE_URL unset → embedded PostgreSQL (PGlite) stored in ./.data/db — zero setup for local use
import { readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import pg from "pg";

// NUMERIC -> JS number, DATE -> 'YYYY-MM-DD' string (no timezone shifting)
const parseNumeric = (v) => (v === null ? null : parseFloat(v));
const parseDate = (v) => v;
pg.types.setTypeParser(1700, parseNumeric);
pg.types.setTypeParser(1082, parseDate);

const g = globalThis;

function usePglite() {
  return !process.env.DATABASE_URL;
}

function pgPool() {
  if (!g.__stocklensPool) {
    const url = process.env.DATABASE_URL;
    g.__stocklensPool = new pg.Pool({
      connectionString: url,
      ssl: url.includes("sslmode=require") ? { rejectUnauthorized: false } : undefined,
      max: 5,
    });
  }
  return g.__stocklensPool;
}

function pglite() {
  if (!g.__stocklensLite) {
    g.__stocklensLite = (async () => {
      const { PGlite } = await import("@electric-sql/pglite");
      const dir = process.env.PGLITE_DIR || path.join(process.cwd(), ".data", "db");
      mkdirSync(dir, { recursive: true });
      const db = new PGlite(dir, { parsers: { 1700: parseNumeric, 1082: parseDate } });
      await db.exec(readFileSync(path.join(process.cwd(), "schema.sql"), "utf8"));
      return db;
    })();
  }
  return g.__stocklensLite;
}

// Hosted Postgres: create/upgrade tables once per server start (schema.sql is idempotent)
function pgReady() {
  if (!g.__stocklensSchema) {
    g.__stocklensSchema = pgPool()
      .query(readFileSync(path.join(process.cwd(), "schema.sql"), "utf8"))
      .catch((e) => { g.__stocklensSchema = undefined; throw e; });
  }
  return g.__stocklensSchema;
}

export async function query(text, params = []) {
  if (usePglite()) return (await (await pglite()).query(text, params)).rows;
  await pgReady();
  return (await pgPool().query(text, params)).rows;
}

export async function one(text, params = []) {
  const rows = await query(text, params);
  return rows[0] ?? null;
}

/** Runs fn({ query }) inside a transaction; rolls back if it throws. */
export async function transaction(fn) {
  if (usePglite()) {
    const db = await pglite();
    return db.transaction((tx) => fn({ query: async (t, p = []) => (await tx.query(t, p)).rows }));
  }
  await pgReady();
  const client = await pgPool().connect();
  try {
    await client.query("BEGIN");
    const out = await fn({ query: async (t, p = []) => (await client.query(t, p)).rows });
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

/** Creates tables (used by `npm run db:init`). */
export async function initSchema() {
  if (usePglite()) {
    await pglite(); // schema runs on open
    return;
  }
  await pgReady();
}

export async function close() {
  if (g.__stocklensLite) await (await g.__stocklensLite).close();
  if (g.__stocklensPool) await g.__stocklensPool.end();
  g.__stocklensLite = g.__stocklensPool = g.__stocklensSchema = undefined;
}
