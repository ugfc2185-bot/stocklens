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
