-- Aplicar após schema-v1.sql. Estrutura histórica de 2f9e2c6.
CREATE TABLE IF NOT EXISTS bank_import_rows (
  id INTEGER PRIMARY KEY NOT NULL,
  source TEXT NOT NULL,
  sourceId TEXT NOT NULL,
  dateISO TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income','expense')),
  amountCents INTEGER NOT NULL CHECK (amountCents > 0),
  description TEXT NOT NULL,
  merchantKey TEXT NOT NULL,
  suggestedCategory TEXT,
  suggestedAction TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','imported','ignored','transfer')),
  category TEXT,
  transactionId INTEGER,
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL,
  UNIQUE(source, sourceId)
);
CREATE INDEX IF NOT EXISTS idx_bank_import_pending
  ON bank_import_rows(source, status, dateISO);
CREATE INDEX IF NOT EXISTS idx_bank_import_merchant
  ON bank_import_rows(source, merchantKey, type, status);
CREATE TABLE IF NOT EXISTS bank_import_rules (
  id INTEGER PRIMARY KEY NOT NULL,
  source TEXT NOT NULL,
  merchantKey TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income','expense')),
  action TEXT NOT NULL CHECK (action IN ('import','ignore','transfer')),
  category TEXT,
  updatedAt INTEGER NOT NULL,
  UNIQUE(source, merchantKey, type)
);
PRAGMA user_version = 2;
