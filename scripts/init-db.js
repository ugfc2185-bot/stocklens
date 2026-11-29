// Creates all tables. Uses DATABASE_URL if set, else the built-in local database (.data/db).
import "./env.js";
import { initSchema, close } from "../src/lib/db.js";

await initSchema();
await close();
console.log(process.env.DATABASE_URL ? "Database schema ready." : "Local database ready (.data/db).");
