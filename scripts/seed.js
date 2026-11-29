// Creates a demo login (demo@stocklens.app / demo12345) with one realistic audit.
import pg from "pg";
import bcrypt from "bcryptjs";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const db = new pg.Client({ connectionString: url, ssl: url.includes("sslmode=require") ? { rejectUnauthorized: false } : undefined });
await db.connect();

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

await db.query("DELETE FROM users WHERE email = 'demo@stocklens.app'");
const { rows: [user] } = await db.query(
  "INSERT INTO users (name, email, password_hash, firm) VALUES ($1,$2,$3,$4) RETURNING id",
  ["Demo Auditor", "demo@stocklens.app", await bcrypt.hash("demo12345", 10), "Demo & Associates, Chartered Accountants"]
);

const { rows: [audit] } = await db.query(
  `INSERT INTO audits (user_id, borrower_name, borrower_address, bank_name, branch, account_no, facility,
     sanctioned_limit, outstanding, stock_margin, debtor_margin, inspection_date, stock_statement_date,
     declared_stock, declared_debtors, declared_creditors, insurance_amount, insurance_expiry, auditor_name, observations)
   VALUES ($1,'Himalaya Steel Traders','Godown No. 4, Sevoke Road, Siliguri 734001','State Bank of India','Siliguri Main',
     '3891XXXX4417','Cash Credit',5000000,4650000,25,40,$2,$3,6200000,2100000,1400000,5500000,$4,
     'Demo & Associates, Chartered Accountants',
     'Stock found stored in a covered godown with hypothecation board displayed. Stock registers maintained manually.')
   RETURNING id`,
  [user.id, daysAgo(0), daysAgo(29), daysAgo(-120)]
);

const stock = [
  ["TMT Bars 12mm Fe500D", "Traded Goods", "MT", 42, 40.5, 56500, daysAgo(6), "good", "Bay A"],
  ["TMT Bars 16mm Fe500D", "Traded Goods", "MT", 25, 25, 55800, daysAgo(12), "good", "Bay A"],
  ["MS Angle 50x50x5", "Traded Goods", "MT", 9, 8.2, 61200, daysAgo(40), "good", "Bay B"],
  ["GI Pipes 1 inch", "Traded Goods", "Nos", 800, 760, 920, daysAgo(210), "good", "Rack 3"],
  ["Binding Wire 20G", "Traded Goods", "Kg", 1800, 1800, 78, daysAgo(18), "good", "Rack 1"],
  ["Rusted MS Sheets (old lot)", "Traded Goods", "MT", 3, 3, 48000, daysAgo(400), "damaged", "Yard"],
];
for (const s of stock) {
  await db.query(
    `INSERT INTO stock_items (audit_id, description, category, unit, book_qty, physical_qty, rate, last_movement_date, condition, location)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, [audit.id, ...s]);
}
const debtors = [
  ["Dooars Construction Co.", 640000, daysAgo(22)],
  ["North Bengal Builders", 455000, daysAgo(48)],
  ["Mahananda Infra Pvt Ltd", 380000, daysAgo(75)],
  ["Teesta Hardware", 290000, daysAgo(130)],
  ["Kalimpong Projects", 210000, daysAgo(220)],
];
for (const d of debtors) await db.query("INSERT INTO debtors (audit_id, party, amount, invoice_date) VALUES ($1,$2,$3,$4)", [audit.id, ...d]);
for (const c of [["Jindal Steel Ltd", 820000], ["SAIL Stockyard Siliguri", 510000]]) {
  await db.query("INSERT INTO creditors (audit_id, party, amount) VALUES ($1,$2,$3)", [audit.id, ...c]);
}

await db.end();
console.log("Seeded. Log in with demo@stocklens.app / demo12345");
