-- StockLens database schema (PostgreSQL)

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  firm          TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audits (
  id                   SERIAL PRIMARY KEY,
  user_id              INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  borrower_name        TEXT NOT NULL,
  borrower_address     TEXT,
  bank_name            TEXT NOT NULL,
  branch               TEXT,
  account_no           TEXT,
  facility             TEXT DEFAULT 'Cash Credit',
  sanctioned_limit     NUMERIC(16,2) NOT NULL DEFAULT 0,
  outstanding          NUMERIC(16,2) NOT NULL DEFAULT 0,
  stock_margin         NUMERIC(5,2)  NOT NULL DEFAULT 25,
  debtor_margin        NUMERIC(5,2)  NOT NULL DEFAULT 40,
  debtor_age_limit     INTEGER       NOT NULL DEFAULT 90,
  slow_moving_days     INTEGER       NOT NULL DEFAULT 180,
  exclude_slow_moving  BOOLEAN       NOT NULL DEFAULT TRUE,
  inspection_date      DATE NOT NULL DEFAULT CURRENT_DATE,
  stock_statement_date DATE,
  declared_stock       NUMERIC(16,2) DEFAULT 0,
  declared_debtors     NUMERIC(16,2) DEFAULT 0,
  declared_creditors   NUMERIC(16,2) DEFAULT 0,
  insurance_amount     NUMERIC(16,2) DEFAULT 0,
  insurance_expiry     DATE,
  auditor_name         TEXT,
  udin                 TEXT,
  observations         TEXT,
  status               TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','final')),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audits_user_idx ON audits(user_id);

CREATE TABLE IF NOT EXISTS stock_items (
  id                 SERIAL PRIMARY KEY,
  audit_id           INTEGER NOT NULL REFERENCES audits(id) ON DELETE CASCADE,
  description        TEXT NOT NULL,
  category           TEXT NOT NULL DEFAULT 'Finished Goods',
  unit               TEXT DEFAULT 'Nos',
  book_qty           NUMERIC(16,3) NOT NULL DEFAULT 0,
  physical_qty       NUMERIC(16,3) NOT NULL DEFAULT 0,
  rate               NUMERIC(16,2) NOT NULL DEFAULT 0,
  last_movement_date DATE,
  condition          TEXT NOT NULL DEFAULT 'good' CHECK (condition IN ('good','slow','obsolete','damaged')),
  location           TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS stock_audit_idx ON stock_items(audit_id);

CREATE TABLE IF NOT EXISTS debtors (
  id           SERIAL PRIMARY KEY,
  audit_id     INTEGER NOT NULL REFERENCES audits(id) ON DELETE CASCADE,
  party        TEXT NOT NULL,
  amount       NUMERIC(16,2) NOT NULL DEFAULT 0,
  invoice_date DATE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS debtors_audit_idx ON debtors(audit_id);

CREATE TABLE IF NOT EXISTS creditors (
  id         SERIAL PRIMARY KEY,
  audit_id   INTEGER NOT NULL REFERENCES audits(id) ON DELETE CASCADE,
  party      TEXT NOT NULL,
  amount     NUMERIC(16,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS creditors_audit_idx ON creditors(audit_id);

CREATE TABLE IF NOT EXISTS photos (
  id         SERIAL PRIMARY KEY,
  audit_id   INTEGER NOT NULL REFERENCES audits(id) ON DELETE CASCADE,
  image_data TEXT NOT NULL,          -- compressed JPEG data URL (resized client-side)
  caption    TEXT,
  lat        DOUBLE PRECISION,
  lng        DOUBLE PRECISION,
  accuracy   DOUBLE PRECISION,
  taken_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS photos_audit_idx ON photos(audit_id);

-- ============================================================
-- v2 migrations (idempotent: safe to run on every start)
-- ============================================================

-- Firms & team roles
CREATE TABLE IF NOT EXISTS firms (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  owner_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS firm_id INTEGER REFERENCES firms(id) ON DELETE CASCADE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'partner';
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;

-- Every user without a firm gets their own firm (as partner)
INSERT INTO firms (name, owner_id)
  SELECT COALESCE(NULLIF(u.firm, ''), u.name || ' (firm)'), u.id FROM users u
  WHERE u.firm_id IS NULL AND NOT EXISTS (SELECT 1 FROM firms f WHERE f.owner_id = u.id);
UPDATE users u SET firm_id = f.id FROM firms f WHERE f.owner_id = u.id AND u.firm_id IS NULL;

ALTER TABLE audits ADD COLUMN IF NOT EXISTS firm_id INTEGER REFERENCES firms(id) ON DELETE CASCADE;
ALTER TABLE audits ADD COLUMN IF NOT EXISTS assigned_to INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE audits ADD COLUMN IF NOT EXISTS report_format TEXT NOT NULL DEFAULT 'general';
ALTER TABLE audits ADD COLUMN IF NOT EXISTS checklist JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE audits ADD COLUMN IF NOT EXISTS finalised_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE audits ADD COLUMN IF NOT EXISTS finalised_at TIMESTAMPTZ;
UPDATE audits a SET firm_id = u.firm_id FROM users u WHERE a.user_id = u.id AND a.firm_id IS NULL;
CREATE INDEX IF NOT EXISTS audits_firm_idx ON audits(firm_id);

-- Team invites
CREATE TABLE IF NOT EXISTS invites (
  id          SERIAL PRIMARY KEY,
  firm_id     INTEGER NOT NULL REFERENCES firms(id) ON DELETE CASCADE,
  email       TEXT,
  role        TEXT NOT NULL DEFAULT 'assistant' CHECK (role IN ('partner','assistant')),
  token_hash  TEXT NOT NULL UNIQUE,
  created_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Email verification & password reset tokens (only a hash is stored)
CREATE TABLE IF NOT EXISTS user_tokens (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL CHECK (kind IN ('verify','reset')),
  token_hash  TEXT NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_tokens_user_idx ON user_tokens(user_id, kind);

-- App-level secrets generated on first start (e.g. session signing key when AUTH_SECRET is not set)
CREATE TABLE IF NOT EXISTS app_secrets (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- v3: consent to terms/privacy at sign-up
ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ;
