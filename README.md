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
- **Bank report formats:** SBI, PNB, Bank of Baroda and General (ICAI illustrative). Each has its own title, addressee, section names, certificate wording and compliance checklist. Picked automatically from the bank name.
- **Compliance checklist** (hypothecation board, stock register, insurance bank clause, related-party debtors…) with Yes / No / N/A and remarks, printed in the report
- **Excel export** with live formulas: the Drawing power sheet is linked to the Stock, Debtors and Creditors sheets, so changing a number in Excel recalculates DP
- **Team accounts for CA firms:** partners and assistants share the firm's audits. Partners assign work, finalise, delete and manage the team. Assistants do the field work. Invite by email or a single-use link.
- **Password reset & email verification** with single-use, expiring tokens (only hashes stored)
- **Draft → Final** workflow: once a partner finalises, the audit is locked until reopened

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
- Every audit query is scoped to the user's firm (`firm_id`), and role checks run on the server, not just in the UI.
- Schema changes are idempotent migrations in `schema.sql`, so existing databases upgrade automatically on start.
- Reset/verification/invite tokens are random 256-bit values; only their SHA-256 hash is stored, and each is single-use with an expiry.

## Run locally
No database setup needed: without `DATABASE_URL` the app uses a built-in embedded PostgreSQL (PGlite) stored in `.data/`.

**Windows:** double-click `setup.bat` the first time (installs everything, adds demo data, opens the app). After that, double-click `start.bat`.

**Any OS:**
```bash
npm install
npm run seed      # partner: demo@stocklens.app / demo12345 · assistant: assistant@stocklens.app / demo12345
npm run dev       # http://localhost:3000
npm test          # DP engine unit tests
```
To use a hosted Postgres instead (e.g. Neon), copy `.env.example` to `.env.local`, set `DATABASE_URL` and `AUTH_SECRET`, then run `npm run db:init`.

## Deploy (free)
1. Create a Postgres database on [Neon](https://neon.tech) and copy the connection string (with `?sslmode=require`).
3. Import the repo into [Vercel](https://vercel.com) and connect a Neon database from the Storage tab (it sets `DATABASE_URL`). Tables and the session signing key are created automatically on first start; `AUTH_SECRET` is optional.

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

## Email
Set `GMAIL_USER` + `GMAIL_APP_PASSWORD` (or `SMTP_URL`) to send real emails. Without them, verification / reset / invite emails are printed in the server window locally. Partners can always create a one-time **reset link** for a teammate from the Team page, so nobody is locked out even without email.

## Backups
- **Daily:** Vercel Cron calls `/api/cron/backup` (see `vercel.json`), which writes a private, gzipped snapshot of every table to Vercel Blob and keeps the newest 14.
- **On demand:** partners can download all of their firm's data as JSON from the Team page; `npm run backup` writes a full snapshot locally.
- **Restore:** `DATABASE_URL=... npm run restore -- backup.json.gz` into an empty database.

## Legal
Terms of Use (`/terms`) and Privacy Policy (`/privacy`) are in `src/app/`; business details live in `src/lib/site.js`. Sign-up requires accepting both. Have them reviewed by a lawyer before a paid launch.

## Roadmap
- Offline mode for godowns with no network (service worker + local queue)
- More bank formats (Canara, Union Bank, HDFC…), editable from the UI
- Audit trail of who changed what

## Disclaimer
DP rules (margins, debtor age limits, treatment of slow-moving stock) vary by bank and sanction terms; all are configurable per audit. The bank report formats follow common bank/ICAI practice. Check them against the latest format your bank circulates (edit `src/lib/formats.js`). Always follow the sanction letter.
