// Creates all tables. Usage: DATABASE_URL=... npm run db:init
import { readFileSync } from "node:fs";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const client = new pg.Client({
  connectionString: url,
  ssl: url.includes("sslmode=require") ? { rejectUnauthorized: false } : undefined,
});
await client.connect();
await client.query(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
await client.end();
console.log("Database schema ready.");
