CREATE TABLE IF NOT EXISTS practitioner (
  prac_id    SERIAL PRIMARY KEY,
  first_name TEXT,
  last_name  TEXT,
  salutation TEXT,
  speciality TEXT,
  ahpra_no   TEXT
);

CREATE TABLE IF NOT EXISTS practice (
  practice_id    SERIAL PRIMARY KEY,
  practice_name  TEXT,
  phone_no       TEXT,
  practice_email TEXT,
  unit_level     TEXT,
  street_name    TEXT,
  street_no      TEXT,
  suburb         TEXT,
  state          TEXT,
  street_type    TEXT,
  post_code      TEXT
);

CREATE TABLE IF NOT EXISTS contact_details (
  prac_id               INTEGER REFERENCES practitioner(prac_id),
  practice_id           INTEGER REFERENCES practice(practice_id),
  practitioner_email    TEXT,
  practitioner_phone_no TEXT,
  PRIMARY KEY (prac_id, practice_id)
);

CREATE TABLE IF NOT EXISTS users (
  user_id         SERIAL PRIMARY KEY,
  account_no      TEXT UNIQUE NOT NULL,
  username        TEXT UNIQUE NOT NULL,
  password_hash   TEXT NOT NULL,
  role            TEXT NOT NULL DEFAULT 'Doctor',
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
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
