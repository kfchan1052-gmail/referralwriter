const Database = require("better-sqlite3")
const { Client } = require("pg")
const path = require("path")
const fs = require("fs")
require("dotenv").config({ path: path.join(__dirname, "../.env") })

const sqlite = new Database(path.join(__dirname, "../db/app.db"))
const pg = new Client({ connectionString: process.env.DATABASE_PUBLIC_URL })

async function migrate() {
  await pg.connect()
  console.log("✅ Connected to Postgres")

  // Run schema
  const schema = fs.readFileSync(path.join(__dirname, "create-pg-schema.sql"), "utf8")
  await pg.query(schema)
  console.log("✅ Schema created")

  // Migrate practitioners
  const practitioners = sqlite.prepare("SELECT * FROM practitioner").all()
  console.log(`Migrating ${practitioners.length} practitioners...`)
  for (const r of practitioners) {
    await pg.query(
      `INSERT INTO practitioner (prac_id, first_name, last_name, salutation, speciality, ahpra_no)
       VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (prac_id) DO NOTHING`,
      [r.prac_id, r.first_name, r.last_name, r.salutation, r.speciality, String(r.ahpra_no || "")]
    )
  }
  // Reset sequence
  await pg.query(`SELECT setval('practitioner_prac_id_seq', (SELECT MAX(prac_id) FROM practitioner))`)
  console.log("✅ Practitioners done")

  // Migrate practices
  const practices = sqlite.prepare("SELECT * FROM practice").all()
  console.log(`Migrating ${practices.length} practices...`)
  for (const r of practices) {
    await pg.query(
      `INSERT INTO practice (practice_id, practice_name, phone_no, practice_email, unit_level, street_name, street_no, suburb, state, street_type, post_code)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT (practice_id) DO NOTHING`,
      [r.practice_id, r.practice_name, String(r.phone_no || ""), r.practice_email, r.unit_level,
       r.street_name, String(r.street_no || ""), r.suburb, r.state, r.street_type, String(r.post_code || "")]
    )
  }
  await pg.query(`SELECT setval('practice_practice_id_seq', (SELECT MAX(practice_id) FROM practice))`)
  console.log("✅ Practices done")

  // Migrate contact_details
  const contacts = sqlite.prepare("SELECT * FROM contact_details").all()
  console.log(`Migrating ${contacts.length} contact details...`)
  for (const r of contacts) {
    await pg.query(
      `INSERT INTO contact_details (prac_id, practice_id, practitioner_email, practitioner_phone_no)
       VALUES ($1,$2,$3,$4) ON CONFLICT (prac_id, practice_id) DO NOTHING`,
      [r.prac_id, r.practice_id, r.practitioner_email, r.practitioner_phone_no]
    )
  }
  console.log("✅ Contact details done")

  // Migrate users
  const users = sqlite.prepare("SELECT * FROM users").all()
  console.log(`Migrating ${users.length} users...`)
  for (const r of users) {
    await pg.query(
      `INSERT INTO users (user_id, account_no, username, password_hash, role, first_name, last_name, salutation, post_nominals, speciality, clinic_name, address_line1, address_line2, phone, email, provider_number, ahpra_number, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) ON CONFLICT (user_id) DO NOTHING`,
      [r.user_id, r.account_no, r.username, r.password_hash, r.role, r.first_name, r.last_name,
       r.salutation, r.post_nominals, r.speciality, r.clinic_name, r.address_line1, r.address_line2,
       r.phone, r.email, r.provider_number, r.ahpra_number, r.created_at]
    )
  }
  await pg.query(`SELECT setval('users_user_id_seq', (SELECT MAX(user_id) FROM users))`)
  console.log("✅ Users done")

  await pg.end()
  console.log("🎉 Migration complete!")
}

migrate().catch(err => {
  console.error("Migration failed:", err)
  process.exit(1)
})
