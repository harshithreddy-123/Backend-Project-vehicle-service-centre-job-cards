-- src/db/schema.sql  (Part 1 - Godsharapwad Harshith Reddy : server core and job cards)
-- Defines the 8 SQLite tables: users, customers, vehicles, job_cards, tasks, parts, job_card_parts, invoices.
-- Shows keys, CHECK rules and the one-active-job-card unique index.
-- Used by db/database.js (run at server start).

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('manager', 'mechanic', 'customer')),
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS customers (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  name       TEXT NOT NULL,
  phone      TEXT NOT NULL UNIQUE,
  email      TEXT,
  address    TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS vehicles (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  reg_number  TEXT NOT NULL UNIQUE,
  make        TEXT NOT NULL,
  model       TEXT NOT NULL,
  year        INTEGER NOT NULL CHECK (year >= 1980),
  fuel_type   TEXT NOT NULL CHECK (fuel_type IN ('petrol', 'diesel', 'cng', 'electric', 'hybrid')),
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS job_cards (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id  INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
  mechanic_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  complaint   TEXT NOT NULL,
  odometer_km INTEGER NOT NULL CHECK (odometer_km >= 0),
  status      TEXT NOT NULL DEFAULT 'open'
              CHECK (status IN ('open', 'assigned', 'in_progress', 'completed',
                                'closed', 'invoice_generated', 'cancelled')),
  opened_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  closed_at   TEXT
);

-- A vehicle can have only one job card that is still being worked on or waiting for its invoice
CREATE UNIQUE INDEX IF NOT EXISTS one_active_job_card
  ON job_cards(vehicle_id) WHERE status IN ('open', 'assigned', 'in_progress', 'completed');

CREATE TABLE IF NOT EXISTS tasks (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  job_card_id   INTEGER NOT NULL REFERENCES job_cards(id) ON DELETE CASCADE,
  description   TEXT NOT NULL,
  labour_charge REAL NOT NULL CHECK (labour_charge > 0),
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done')),
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS parts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  part_code  TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  unit_price REAL NOT NULL CHECK (unit_price > 0),
  stock_qty  INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Parts used on a job card. unit_price is the price at the time of use.
CREATE TABLE IF NOT EXISTS job_card_parts (
  job_card_id INTEGER NOT NULL REFERENCES job_cards(id) ON DELETE CASCADE,
  part_id     INTEGER NOT NULL REFERENCES parts(id) ON DELETE RESTRICT,
  quantity    INTEGER NOT NULL CHECK (quantity > 0),
  unit_price  REAL NOT NULL CHECK (unit_price > 0),
  PRIMARY KEY (job_card_id, part_id)
);

CREATE TABLE IF NOT EXISTS invoices (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  job_card_id    INTEGER NOT NULL UNIQUE REFERENCES job_cards(id) ON DELETE RESTRICT,
  invoice_number TEXT UNIQUE,
  file_path      TEXT,
  labour_total   REAL NOT NULL,
  parts_total    REAL NOT NULL,
  total          REAL NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'paid')),
  issued_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  paid_at        TEXT
);
