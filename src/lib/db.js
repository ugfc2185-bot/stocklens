import pg from "pg";

// NUMERIC -> JS number, DATE -> 'YYYY-MM-DD' string (no timezone shifting)
pg.types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v)));
pg.types.setTypeParser(1082, (v) => v);

const globalForPg = globalThis;

function makePool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return new pg.Pool({
    connectionString: url,
    ssl: url.includes("sslmode=require") ? { rejectUnauthorized: false } : undefined,
    max: 5,
  });
}

export function pool() {
  if (!globalForPg.__stocklensPool) globalForPg.__stocklensPool = makePool();
  return globalForPg.__stocklensPool;
}

export async function query(text, params = []) {
  const res = await pool().query(text, params);
  return res.rows;
}

export async function one(text, params = []) {
  const rows = await query(text, params);
  return rows[0] ?? null;
}
