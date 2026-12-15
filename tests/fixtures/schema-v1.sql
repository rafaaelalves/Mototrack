-- Estrutura histórica de 98233b6.
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY NOT NULL,
  dateISO TEXT NOT NULL,
  type TEXT NOT NULL,
  amountCents INTEGER NOT NULL,
  title TEXT NOT NULL,
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL,
  deletedAt INTEGER,
  notes TEXT,
  category TEXT,
  distanceMeters INTEGER
);
CREATE INDEX IF NOT EXISTS idx_transactions_active_date
  ON transactions(deletedAt, dateISO);
PRAGMA user_version = 1;
