# StockLens — Bank Stock Audit App

A web app (works on phone as an installable PWA) for chartered accountants doing **bank-appointed stock audits** in India. Record stock on-site, capture geotagged photos, and get the **drawing power (DP)** calculation, red flags and a bank-format report automatically.

> Built by a practising audit professional to replace the paper + Excel workflow used in stock audits today.

## The problem
Stock audits for cash-credit borrowers are still done on paper and Excel. The auditor counts stock in the godown, re-types it into a spreadsheet, works out drawing power by hand, attaches photos separately and formats a report for the bank. It's slow and error-prone, and there's no proof of when or where the photos were taken.

## What it does
- **Stock verification:** book qty vs physical qty, rate, value variance, condition, location
- **Automatic slow-moving detection** from last movement date (configurable threshold)
- **Book debts ageing** (0–30 / 31–60 / 61–90 / 91–180 / >180 days) with an eligibility cut-off
- **Drawing power engine:** `(eligible stock − creditors) × (1 − stock margin) + eligible debtors × (1 − debtor margin)`, capped at the sanctioned limit, then compared with the outstanding balance and with the borrower's own stock statement
- **Red flags:** DP shortfall, stock statement older than 3 months, stock shortage vs statement, under-insurance or expired policy, creditors exceeding stock, and more
- **Geotagged photos:** camera capture on mobile, compressed client-side, with GPS and timestamp stamped
- **CSV / Excel paste import** for stock, debtors and creditors (handles `DD-MM-YYYY` dates)
- **Bank-format report:** 10 sections, printable / Save as PDF, with UDIN sign-off
- **Draft → Final** workflow that locks the audit once issued
- Multi-user: each auditor only sees their own audits

## Tech stack
| Layer | Choice |
|---|---|
| Frontend + API | Next.js (App Router, React 19) |
| Database | PostgreSQL: Neon in production via `pg`, embedded PGlite for zero-setup local use |
| Auth | bcrypt password hashes + signed JWT in an httpOnly cookie (`jose`) |
| Tests | Node's built-in test runner (`node --test`) |
| Deploy | Vercel + Neon |

## Architecture
```
Browser (React)  ──fetch──►  Next.js route handlers  ──SQL──►  PostgreSQL
      │                         │  validate (fields.js)
      └── dp.js (shared) ◄──────┘  ownership check per audit
```
- `src/lib/dp.js` is the drawing power engine. It's pure functions with no I/O, **shared by the browser (live recalculation) and the server (report)**, so both always agree. Covered by unit tests.
- `src/lib/fields.js` whitelists and type-checks every column, so SQL is always parameterised and column names never come from user input.
- Bulk imports run inside a single transaction: either every row goes in or none do.
- Every audit query checks `user_id`, so one auditor can't read another's data.

## Run locally
No database setup needed: without `DATABASE_URL` the app uses a built-in embedded PostgreSQL (PGlite) stored in `.data/`.

**Windows:** double-click `setup.bat` the first time (installs everything, adds demo data, opens the app). After that, double-click `start.bat`.

**Any OS:**
```bash
npm install
npm run seed      # demo login: demo@stocklens.app / demo12345
npm run dev       # http://localhost:3000
npm test          # DP engine unit tests
```
To use a hosted Postgres instead (e.g. Neon), copy `.env.example` to `.env.local`, set `DATABASE_URL` and `AUTH_SECRET`, then run `npm run db:init`.

## Deploy (free)
1. Create a Postgres database on [Neon](https://neon.tech) and copy the connection string (with `?sslmode=require`).
2. Run `DATABASE_URL=... npm run db:init` once.
3. Import the repo into [Vercel](https://vercel.com) and set `DATABASE_URL` and `AUTH_SECRET` (generate with `openssl rand -hex 32`).

## Project structure
```
schema.sql                     database schema
scripts/                       init-db, seed
src/lib/dp.js                  drawing power engine (+ dp.test.js)
src/lib/fields.js              input validation / whitelists
src/app/api/                   REST API (auth, audits, items)
src/app/audits/[id]/           audit workspace + printable report
src/components/                Workspace, ItemTable, Photos, DPBreakdown, AuditForm
```

## Roadmap
- Offline mode for godowns with no network (service worker + local queue)
- Bank-specific report templates (SBI, PNB, BoB formats)
- Excel export of the full working
- Team accounts for CA firms (partner reviews, article assistants do the field work)

## Disclaimer
DP rules (margins, debtor age limits, treatment of slow-moving stock) vary by bank and sanction terms. All of them are configurable per audit. Always follow the sanction letter.
