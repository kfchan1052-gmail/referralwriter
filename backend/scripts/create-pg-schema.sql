-- ============================================================
-- ReferralWriter AI – PostgreSQL schema (source of truth)
-- All changes must also be reflected in server.js migrations.
-- ============================================================

CREATE TABLE IF NOT EXISTS practitioner (
  prac_id    SERIAL PRIMARY KEY,
  first_name TEXT,
  last_name  TEXT,
  salutation TEXT,
  speciality TEXT,
  ahpra_no   TEXT
  -- NOTE: all columns are nullable in the live PostgreSQL schema.
  -- The original SQLite schema had NOT NULL on first_name, last_name,
  -- salutation, speciality — those constraints were dropped on migration.
);

CREATE TABLE IF NOT EXISTS practice (
  practice_id    SERIAL PRIMARY KEY,
  practice_name  TEXT,
  phone_no       TEXT,
  practice_email TEXT,
  fax            TEXT,
  unit_level     TEXT,
  street_no      TEXT,
  street_name    TEXT,
  street_type    TEXT,
  suburb         TEXT,
  state          TEXT,
  post_code      TEXT,
  address_line1  TEXT,   -- free-form alternative / derived from street fields
  address_line2  TEXT
);

CREATE TABLE IF NOT EXISTS contact_details (
  prac_id               INTEGER REFERENCES practitioner(prac_id),
  practice_id           INTEGER REFERENCES practice(practice_id),
  practitioner_email    TEXT,
  practitioner_phone_no TEXT,
  preset_name           VARCHAR(255),     -- user-defined label, e.g. "Main Clinic"
  is_default            BOOLEAN NOT NULL DEFAULT false,  -- one default per practitioner
  is_searchable         BOOLEAN NOT NULL DEFAULT false,  -- shows in recipient search
  firebase_uid          VARCHAR(128),     -- NULL for legacy/imported rows
  PRIMARY KEY (prac_id, practice_id)
);
-- Partial unique index: only one is_default=true row allowed per practitioner
-- CREATE UNIQUE INDEX contact_details_one_default_per_prac
--   ON contact_details (prac_id) WHERE is_default = true;

CREATE TABLE IF NOT EXISTS users (
  user_id         SERIAL PRIMARY KEY,
  account_no      TEXT UNIQUE NOT NULL,
  username        TEXT UNIQUE NOT NULL,
  password_hash   TEXT NOT NULL,
  role            TEXT NOT NULL DEFAULT 'Doctor',
  status          TEXT NOT NULL DEFAULT 'approved',
  first_name      TEXT,
  last_name       TEXT,
  salutation      TEXT DEFAULT 'Dr',
  post_nominals   TEXT,
  speciality      TEXT,
  clinic_name     TEXT,
  address_line1   TEXT,
  address_line2   TEXT,
  phone           TEXT,
  email           TEXT,
  provider_number TEXT,
  ahpra_number    TEXT,
  signature_image TEXT,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS firebase_users (
  user_id            SERIAL PRIMARY KEY,
  firebase_uid       TEXT UNIQUE NOT NULL,
  account_no         TEXT UNIQUE NOT NULL,
  username           TEXT UNIQUE NOT NULL,
  role               TEXT NOT NULL DEFAULT 'Doctor',
  status             TEXT NOT NULL DEFAULT 'approved',
  first_name         TEXT,
  last_name          TEXT,
  salutation         TEXT DEFAULT 'Dr',
  post_nominals      TEXT,
  speciality         TEXT,
  clinic_name        TEXT,
  address_line1      TEXT,
  address_line2      TEXT,
  phone              TEXT,
  email              TEXT,
  provider_number    TEXT,
  ahpra_number       TEXT,
  signature_image    TEXT,
  practitioner_id    INTEGER REFERENCES practitioner(prac_id),  -- NULL = no preset yet
  onboarding_complete BOOLEAN NOT NULL DEFAULT false,
  created_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
