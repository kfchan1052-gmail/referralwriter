// ========================================
// OPTION 2 - MODERATE API (PORT 3003)
// Branch: postgres-migration
// Database: PostgreSQL
// ========================================

const express = require("express");
const cors = require("cors");
const fs = require("fs");
const multer = require("multer");
const upload = multer({ dest: "/tmp/" });
const path = require("path");
const nodemailer = require("nodemailer");
const Anthropic = require("@anthropic-ai/sdk");
const session = require("express-session");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const { requireFirebaseAuth } = require("./middleware/firebase-auth");

const app = express();
const PORT = 3003;

// ==================== POSTGRES POOL ====================
const db = require("./lib/db");

// ==================== SESSION STORE (pg-based) ====================
const pgSession = require("connect-pg-simple")(session);

// Middleware
app.use(cors({
  origin: function(origin, callback) {
    const allowed = [
      "http://localhost:3000",
      "http://localhost:3001",
      "http://localhost:3002",
      "http://10.0.0.226:3002",
      "https://referralwriter-api-production.up.railway.app",
      "https://pleasant-truth-production-0000.up.railway.app"
    ]
    if (!origin || allowed.includes(origin)) {
      callback(null, true)
    } else {
      console.log('CORS blocked:', origin)
      callback(new Error('Not allowed by CORS'))
    }
  },
  credentials: true
}));
app.use(express.json());
app.use('/public', express.static(path.join(__dirname, 'public')));


app.set("trust proxy", 1);
app.use(session({
  store: new pgSession({
    pool: db,
    tableName: "session",
    createTableIfMissing: true,
  }),
  secret: process.env.SESSION_SECRET || "referralwriter-secret-key",
  resave: false,
  saveUninitialized: false,
cookie: { 
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000,
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax'
  }

}));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

const relaxedRecommendation = require("./functions/relaxedRecommendation.js");

// ==================== PRACTITIONERS ROUTES ====================
const practitionersRouter = express.Router();

practitionersRouter.get("/", async (req, res) => {
  try {
    const {
      speciality,
      suburb,
      first_name,
      last_name,
      limit = 50,
      offset = 0
    } = req.query;

    const whereClauses = [];
    const params = [];
    let i = 1;
    let needsJoin = false;

    if (suburb) needsJoin = true;

    if (speciality) {
      whereClauses.push(`p.speciality ILIKE $${i++}`);
      params.push(`%${speciality}%`);
    }
    if (first_name) {
      whereClauses.push(`p.first_name ILIKE $${i++}`);
      params.push(`%${first_name}%`);
    }
    if (last_name) {
      whereClauses.push(`p.last_name ILIKE $${i++}`);
      params.push(`%${last_name}%`);
    }
    if (suburb) {
      whereClauses.push(`pr.suburb ILIKE $${i++}`);
      params.push(`%${suburb}%`);
    }

    const joinClause = needsJoin
      ? `JOIN contact_details c ON p.prac_id = c.prac_id JOIN practice pr ON c.practice_id = pr.practice_id`
      : "";
    const whereClause = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

    const sql = `
      SELECT DISTINCT p.prac_id, p.first_name, p.last_name, p.salutation, p.speciality, p.ahpra_no
      FROM practitioner p ${joinClause} ${whereClause}
      ORDER BY p.last_name, p.first_name
      LIMIT $${i++} OFFSET $${i++}
    `;
    params.push(parseInt(limit), parseInt(offset));

    const countSql = `
      SELECT COUNT(DISTINCT p.prac_id) as total
      FROM practitioner p ${joinClause} ${whereClause}
    `;
    const countParams = params.slice(0, -2);

    const [dataResult, countResult] = await Promise.all([
      db.query(sql, params),
      db.query(countSql, countParams),
    ]);

    res.json({
      success: true,
      count: dataResult.rows.length,
      total: parseInt(countResult.rows[0].total),
      offset: parseInt(offset),
      limit: parseInt(limit),
      data: dataResult.rows,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

practitionersRouter.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const practResult = await db.query("SELECT * FROM practitioner WHERE prac_id = $1", [id]);
    if (practResult.rows.length === 0) {
      return res.status(404).json({ success: false, error: "Practitioner not found" });
    }
    const practitioner = practResult.rows[0];

    const practicesResult = await db.query(`
      SELECT pr.*, c.practitioner_email, c.practitioner_phone_no
      FROM contact_details c
      JOIN practice pr ON c.practice_id = pr.practice_id
      WHERE c.prac_id = $1
    `, [id]);

    res.json({
      success: true,
      data: { ...practitioner, practices: practicesResult.rows }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== PRACTICES ROUTES ====================
const practicesRouter = express.Router();

practicesRouter.get("/", async (req, res) => {
  try {
    const { suburb, postcode, practice_name, limit = 50, offset = 0 } = req.query;
    const whereClauses = ["1=1"];
    const params = [];
    let i = 1;

    if (suburb) { whereClauses.push(`suburb ILIKE $${i++}`); params.push(`%${suburb}%`); }
    if (postcode) { whereClauses.push(`post_code = $${i++}`); params.push(postcode); }
    if (practice_name) { whereClauses.push(`practice_name ILIKE $${i++}`); params.push(`%${practice_name}%`); }

    const sql = `SELECT * FROM practice WHERE ${whereClauses.join(" AND ")} ORDER BY practice_name LIMIT $${i++} OFFSET $${i++}`;
    params.push(parseInt(limit), parseInt(offset));

    const countSql = `SELECT COUNT(*) as total FROM practice WHERE ${whereClauses.join(" AND ")}`;
    const countParams = params.slice(0, -2);

    const [dataResult, countResult] = await Promise.all([
      db.query(sql, params),
      db.query(countSql, countParams),
    ]);

    res.json({
      success: true,
      count: dataResult.rows.length,
      total: parseInt(countResult.rows[0].total),
      offset: parseInt(offset),
      limit: parseInt(limit),
      data: dataResult.rows,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

practicesRouter.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const practiceResult = await db.query("SELECT * FROM practice WHERE practice_id = $1", [id]);
    if (practiceResult.rows.length === 0) {
      return res.status(404).json({ success: false, error: "Practice not found" });
    }
    const practice = practiceResult.rows[0];

    const practitionersResult = await db.query(`
      SELECT p.*, c.practitioner_email, c.practitioner_phone_no
      FROM contact_details c
      JOIN practitioner p ON c.prac_id = p.prac_id
      WHERE c.practice_id = $1
    `, [id]);

    res.json({
      success: true,
      data: { ...practice, practitioners: practitionersResult.rows }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== SEARCH ROUTES ====================
const searchRouter = express.Router();

searchRouter.post("/recommend", async (req, res) => {
  try {
    const params = req.body;
    const limit = req.body.limit || 10;
    const result = await relaxedRecommendation(db, params, limit);
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

searchRouter.get("/quick", async (req, res) => {
  try {
    const { q, type = "all", limit = 10 } = req.query;

    if (!q || q.length < 2) {
      return res.json({ success: true, data: { practitioners: [], practices: [] } });
    }

    const results = { practitioners: [], practices: [] };

    if (type === "all" || type === "practitioners") {
      const r = await db.query(`
        SELECT prac_id as id, first_name || ' ' || last_name as name, speciality, 'practitioner' as type
        FROM practitioner
        WHERE first_name ILIKE $1 OR last_name ILIKE $1 OR speciality ILIKE $1
        LIMIT $2
      `, [`%${q}%`, parseInt(limit)]);
      results.practitioners = r.rows;
    }

    if (type === "all" || type === "practices") {
      const r = await db.query(`
        SELECT practice_id as id, practice_name as name, suburb, 'practice' as type
        FROM practice
        WHERE practice_name ILIKE $1 OR suburb ILIKE $1
        LIMIT $2
      `, [`%${q}%`, parseInt(limit)]);
      results.practices = r.rows;
    }

    res.json({ success: true, data: results });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

searchRouter.get("/advanced", async (req, res) => {
  try {
    const { first_name, last_name, speciality, practice_name, suburb, postcode, street_name, limit = 20 } = req.query;

    const whereClauses = ["1=1"];
    const params = [];
    let i = 1;

    if (first_name) { whereClauses.push(`p.first_name ILIKE $${i++}`); params.push(`%${first_name}%`); }
    if (last_name) { whereClauses.push(`p.last_name ILIKE $${i++}`); params.push(`%${last_name}%`); }
    if (speciality) { whereClauses.push(`p.speciality ILIKE $${i++}`); params.push(`%${speciality}%`); }
    if (practice_name) { whereClauses.push(`pr.practice_name ILIKE $${i++}`); params.push(`%${practice_name}%`); }
    if (suburb) { whereClauses.push(`pr.suburb ILIKE $${i++}`); params.push(`%${suburb}%`); }
    if (postcode) { whereClauses.push(`pr.post_code = $${i++}`); params.push(postcode); }
    if (street_name) { whereClauses.push(`pr.street_name ILIKE $${i++}`); params.push(`%${street_name}%`); }

    params.push(parseInt(limit));

    const sql = `
      SELECT p.prac_id, p.first_name, p.last_name, p.salutation, p.speciality, p.ahpra_no,
             pr.practice_id, pr.practice_name, pr.street_no, pr.street_name, pr.suburb, pr.post_code,
             c.practitioner_email, c.practitioner_phone_no
      FROM contact_details c
      JOIN practitioner p ON p.prac_id = c.prac_id
      JOIN practice pr ON pr.practice_id = c.practice_id
      WHERE ${whereClauses.join(" AND ")}
      LIMIT $${i}
    `;

    const result = await db.query(sql, params);
    res.json({ success: true, count: result.rows.length, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== UTILITY ROUTES ====================
const utilityRouter = express.Router();

utilityRouter.get("/specialities", async (req, res) => {
  try {
    const result = await db.query(`
      SELECT DISTINCT speciality, COUNT(*) as count
      FROM practitioner WHERE speciality IS NOT NULL
      GROUP BY speciality ORDER BY speciality
    `);
    res.json({ success: true, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

utilityRouter.get("/suburbs", async (req, res) => {
  try {
    const result = await db.query(`
      SELECT DISTINCT suburb, COUNT(*) as count
      FROM practice WHERE suburb IS NOT NULL
      GROUP BY suburb ORDER BY suburb
    `);
    res.json({ success: true, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

utilityRouter.get("/postcodes", async (req, res) => {
  try {
    const result = await db.query(`
      SELECT DISTINCT post_code, suburb, COUNT(*) as count
      FROM practice WHERE post_code IS NOT NULL
      GROUP BY post_code, suburb ORDER BY post_code
    `);
    res.json({ success: true, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

utilityRouter.get("/stats", async (req, res) => {
  try {
    const [p, pr, c, s, sub] = await Promise.all([
      db.query("SELECT COUNT(*) as count FROM practitioner"),
      db.query("SELECT COUNT(*) as count FROM practice"),
      db.query("SELECT COUNT(*) as count FROM contact_details"),
      db.query("SELECT COUNT(DISTINCT speciality) as count FROM practitioner"),
      db.query("SELECT COUNT(DISTINCT suburb) as count FROM practice"),
    ]);
    res.json({
      success: true,
      data: {
        total_practitioners: parseInt(p.rows[0].count),
        total_practices: parseInt(pr.rows[0].count),
        total_contacts: parseInt(c.rows[0].count),
        unique_specialities: parseInt(s.rows[0].count),
        unique_suburbs: parseInt(sub.rows[0].count),
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== AUTH SETUP ====================

async function initUsersTable() {
  await db.query(`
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
    )
  `);

// Add status column if it doesn't exist (for existing DBs)
  await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved'`);
  // Add signature_image column if it doesn't exist (for existing DBs)
  await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS signature_image TEXT`);


  const countResult = await db.query("SELECT COUNT(*) as c FROM users");
  if (parseInt(countResult.rows[0].c) === 0) {
    const hash = bcrypt.hashSync("admin123", 10);
    await db.query(`
      INSERT INTO users (account_no, username, password_hash, role, first_name, last_name, salutation, clinic_name)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
    `, ["USR001", "admin", hash, "Admin", "Admin", "User", "", "ReferralWriter"]);
    console.log("✅ Default admin created: username=admin, password=admin123");
  }

  const andrewResult = await db.query("SELECT COUNT(*) as c FROM users WHERE username = $1", ["adelaidetoothremovals@gmail.comaa"]);
  if (parseInt(andrewResult.rows[0].c) === 0) {
    await db.query(`
      INSERT INTO users (account_no, username, password_hash, role, first_name, last_name, salutation, post_nominals, speciality, clinic_name, address_line1, address_line2, phone, email, provider_number)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
    `, ["USR004", "adelaidetoothremovals@gmail.comaa", "$2b$10$UWJlULGS3HkcSh3Edrk2R.if2huOSGTt1t23ZXumgBs2cY3WO4oRK",
        "Doctor", "Andrew", "Chan", "Dr", "BDS MD FRACDS", "Dentist / Medical Doctor",
        "Adelaide Tooth Removals & Dental Implants", "480 Specialist Centre",
        "480 North East Rd, Windsor Gardens, SA 5082", "(08) 8164 5546",
        "adelaidetoothremovals@gmail.comaa", "419780XK"]);
    console.log("✅ Andrew Chan seeded");
  }
}

function requireAuth(req, res, next) {
  if (req.session && req.session.userId) return next();
  return res.status(401).json({ success: false, error: "Unauthorised. Please log in." });
}

function requireAdmin(req, res, next) {
  if (req.session && req.session.role === "Admin") return next();
  return res.status(403).json({ success: false, error: "Admin access required." });
}
async function generateAccountNo() {
  const result = await db.query("SELECT account_no FROM users ORDER BY account_no DESC LIMIT 1");
  if (result.rows.length === 0) return "USR001";
  const num = parseInt(result.rows[0].account_no.replace("USR", "")) + 1;
  return "USR" + String(num).padStart(3, "0");
}
// ==================== AUTH ROUTES ====================
const authRouter = express.Router();

authRouter.post("/login", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ success: false, error: "Username and password required." });
  }
  const result = await db.query("SELECT * FROM users WHERE username = $1", [username]);
  const user = result.rows[0];
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ success: false, error: "Invalid username or password." });
  }
if (user.status === "pending") {
    return res.status(403).json({ success: false, error: "Your account is pending admin approval." });
  }

  req.session.userId = user.user_id;
  req.session.username = user.username;
  req.session.role = user.role;
  req.session.accountNo = user.account_no;
  const { password_hash, ...safeUser } = user;
  res.json({ success: true, user: safeUser });
});

authRouter.post("/logout", (req, res) => {
  req.session.destroy(() => res.json({ success: true, message: "Logged out." }));
});

authRouter.post("/signature", async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ success: false, error: "Unauthorised. Please log in." });
  }
  const { signature_image } = req.body;
  if (!signature_image || !signature_image.startsWith("data:image/")) {
    return res.status(400).json({ success: false, error: "Invalid signature data." });
  }
  await db.query("UPDATE users SET signature_image = $1 WHERE user_id = $2", [signature_image, req.session.userId]);
  res.json({ success: true });
});

authRouter.post("/signup-request", async (req, res) => {
  const { username, password, salutation, first_name, last_name,
          post_nominals, speciality, clinic_name, address_line1,
          address_line2, phone, email, provider_number, ahpra_number } = req.body
  if (!username || !password || !first_name || !last_name) {
    return res.status(400).json({ success: false, error: "Required fields missing." })
  }
  try {
    const existing = await db.query("SELECT user_id FROM users WHERE username = $1", [username])
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, error: "An account with this email already exists." })
    }
    const account_no = await generateAccountNo()
    const password_hash = bcrypt.hashSync(password, 10)
    await db.query(`
      INSERT INTO users (account_no, username, password_hash, role, first_name, last_name,
        salutation, post_nominals, speciality, clinic_name, address_line1, address_line2,
        phone, email, provider_number, ahpra_number, status)
      VALUES ($1,$2,$3,'Doctor',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'pending')
    `, [account_no, username, password_hash, first_name, last_name, salutation || 'Dr',
        post_nominals, speciality, clinic_name, address_line1, address_line2,
        phone, email || username, provider_number, ahpra_number])
    res.json({ success: true, message: "Account request received." })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
})








authRouter.get("/me", async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ success: false, error: "Not logged in." });
  }
  const result = await db.query("SELECT * FROM users WHERE user_id = $1", [req.session.userId]);
  if (result.rows.length === 0) return res.status(404).json({ success: false, error: "User not found." });
  const { password_hash, ...safeUser } = result.rows[0];
  res.json({ success: true, user: safeUser });
});

authRouter.put("/update-profile", async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ success: false, error: "Unauthorised. Please log in." });
  }
  const {
    salutation, first_name, last_name, email, phone,
    post_nominals, speciality, ahpra_number, provider_number,
    clinic_name, address_line1, address_line2,
    current_password, new_password,
  } = req.body;

  try {
    // Handle password change if requested
    if (new_password) {
      const userResult = await db.query("SELECT password_hash FROM users WHERE user_id = $1", [req.session.userId]);
      const isMatch = await bcrypt.compare(current_password || "", userResult.rows[0].password_hash);
      if (!isMatch) {
        return res.status(400).json({ success: false, error: "Current password is incorrect." });
      }
      const newHash = bcrypt.hashSync(new_password, 10);
      await db.query("UPDATE users SET password_hash = $1 WHERE user_id = $2", [newHash, req.session.userId]);
    }

    await db.query(`
      UPDATE users SET
        salutation = COALESCE($1, salutation),
        first_name = COALESCE($2, first_name),
        last_name = COALESCE($3, last_name),
        email = COALESCE($4, email),
        phone = COALESCE($5, phone),
        post_nominals = COALESCE($6, post_nominals),
        speciality = COALESCE($7, speciality),
        ahpra_number = COALESCE($8, ahpra_number),
        provider_number = COALESCE($9, provider_number),
        clinic_name = COALESCE($10, clinic_name),
        address_line1 = COALESCE($11, address_line1),
        address_line2 = COALESCE($12, address_line2)
      WHERE user_id = $13
    `, [
      salutation || null, first_name || null, last_name || null,
      email || null, phone || null, post_nominals || null,
      speciality || null, ahpra_number || null, provider_number || null,
      clinic_name || null, address_line1 || null, address_line2 || null,
      req.session.userId,
    ]);

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});






// ==================== USER MANAGEMENT ROUTES ====================
const usersRouter = express.Router();

usersRouter.get("/pending", requireAuth, requireAdmin, async (req, res) => {
  try {
    const result = await db.query(
      "SELECT user_id, account_no, username, role, first_name, last_name, salutation, speciality, clinic_name, email, phone, status, created_at FROM users WHERE status = 'pending' ORDER BY created_at DESC"
    )
    res.json({ success: true, data: result.rows })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
})

usersRouter.post("/:id/approve", requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params
  await db.query("UPDATE users SET status = 'approved' WHERE user_id = $1", [id])
  const userResult = await db.query("SELECT * FROM users WHERE user_id = $1", [id])
  const user = userResult.rows[0]
  if (user?.email) {
    try {
      await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: user.email,
        subject: "ReferralWriter AI — Account Approved",
        html: `<p>Dear ${user.salutation || ""} ${user.first_name} ${user.last_name},</p>
               <p>Your ReferralWriter AI account has been approved. You can now log in at:</p>
               <p><a href="https://referralwriter-api-production.up.railway.app">ReferralWriter AI</a></p>
               <p>Your username is: <strong>${user.username}</strong></p>
               <p>Regards,<br/>ReferralWriter AI</p>`
      })
    } catch (e) { console.error("Approval email failed:", e.message) }
  }
  res.json({ success: true, message: "User approved." })
})
usersRouter.post("/:id/reject", requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params
  const userResult = await db.query("SELECT * FROM users WHERE user_id = $1", [id])
  const user = userResult.rows[0]
  await db.query("DELETE FROM users WHERE user_id = $1 AND status = 'pending'", [id])
  if (user?.email) {
    try {
      await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: user.email,
        subject: "ReferralWriter AI — Account Request Update",
        html: `<p>Dear ${user.salutation || ""} ${user.first_name} ${user.last_name},</p>
               <p>Unfortunately your ReferralWriter AI account request has not been approved at this time.</p>
               <p>Please contact your clinic administrator for further information.</p>
               <p>Regards,<br/>ReferralWriter AI</p>`
      })
    } catch (e) { console.error("Rejection email failed:", e.message) }
  }
  res.json({ success: true, message: "User rejected and removed." })
})

usersRouter.get("/", requireAuth, requireAdmin, async (req, res) => {
  const result = await db.query(
    "SELECT user_id, account_no, username, role, first_name, last_name, salutation, speciality, clinic_name, email, phone, created_at FROM users ORDER BY account_no"
  );
  res.json({ success: true, data: result.rows });
});

usersRouter.post("/", requireAuth, requireAdmin, async (req, res) => {
  const { username, password, role, first_name, last_name, salutation, post_nominals, speciality, clinic_name, address_line1, address_line2, phone, email, provider_number, ahpra_number } = req.body;
  if (!username || !password) {
    return res.status(400).json({ success: false, error: "Username and password required." });
  }
  const existing = await db.query("SELECT user_id FROM users WHERE username = $1", [username]);
  if (existing.rows.length > 0) {
    return res.status(409).json({ success: false, error: "Username already exists." });
  }
  const account_no = await generateAccountNo();
  const password_hash = bcrypt.hashSync(password, 10);
  await db.query(`
    INSERT INTO users (account_no, username, password_hash, role, first_name, last_name, salutation, post_nominals, speciality, clinic_name, address_line1, address_line2, phone, email, provider_number, ahpra_number)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
  `, [account_no, username, password_hash, role || "Doctor", first_name, last_name, salutation || "Dr", post_nominals, speciality, clinic_name, address_line1, address_line2, phone, email, provider_number, ahpra_number]);
  res.json({ success: true, account_no, message: "User created." });
});

usersRouter.put("/:id", requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { role, first_name, last_name, salutation, post_nominals, speciality, clinic_name, address_line1, address_line2, phone, email, provider_number, ahpra_number, password } = req.body;
  const userResult = await db.query("SELECT * FROM users WHERE user_id = $1", [id]);
  if (userResult.rows.length === 0) return res.status(404).json({ success: false, error: "User not found." });
  if (password) {
    const hash = bcrypt.hashSync(password, 10);
    await db.query("UPDATE users SET password_hash = $1 WHERE user_id = $2", [hash, id]);
  }
  await db.query(`
    UPDATE users SET role=$1, first_name=$2, last_name=$3, salutation=$4, post_nominals=$5, speciality=$6, clinic_name=$7, address_line1=$8, address_line2=$9, phone=$10, email=$11, provider_number=$12, ahpra_number=$13 WHERE user_id=$14
  `, [role, first_name, last_name, salutation, post_nominals, speciality, clinic_name, address_line1, address_line2, phone, email, provider_number, ahpra_number, id]);
  res.json({ success: true, message: "User updated." });
});

usersRouter.delete("/:id", requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  if (parseInt(id) === req.session.userId) {
    return res.status(400).json({ success: false, error: "Cannot delete your own account." });
  }
  await db.query("DELETE FROM users WHERE user_id = $1", [id]);
  res.json({ success: true, message: "User deleted." });
});

// ==================== AI ROUTES ====================
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const aiRouter = express.Router();

aiRouter.post("/polish", requireFirebaseAuth, async (req, res) => {
  try {
    const { body } = req.body;
    if (!body || body.trim().length === 0) {
      return res.status(400).json({ success: false, error: "No text provided to polish." });
    }
    const message = await anthropic.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1024,
      messages: [{
        role: "user",
        content: `You are a medical secretary helping to polish referral letter content. 
Please improve the following text by:
1. Fixing any grammar and spelling errors
2. Restructuring it into a professional medical letter format
3. Keeping the same medical information and facts
4. Using formal, professional language appropriate for a medical referral letter
5. Return ONLY the polished text, no explanations or preamble

Text to polish:
${body}`
      }]
    });
    const polished = message.content[0].text;
    res.json({ success: true, polished });
  } catch (error) {
    console.error("AI polish error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

aiRouter.post("/parse-dictation", async (req, res) => {
  try {
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ success: false, error: "No text provided." });

    const message = await anthropic.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1000,
      messages: [{
        role: "user",
        content: `You are a medical referral letter assistant. Extract structured information from this dictated text and return ONLY a JSON object with these fields (omit any field not mentioned):

SENDER (first-person speaker):
- senderFirstName, senderLastName, senderSpeciality
- senderClinicHint (short clinic/location name from first-person reference e.g. "Royal Adelaide")
- senderSuburb

RECIPIENT:
- recipientSalutation (ONLY one of: Dr / Mr / Mrs / Ms / Prof - never a first name. If recipient is a specialist, default to "Dr")
- recipientFirstName (first name only, never a salutation word)
- recipientLastName
- recipientSpeciality
- recipientClinicName (the name of the clinic or hospital, NOT a suburb or city name)
- recipientSuburb (the suburb or city where the recipient works, e.g. if text says "works in Essendon" -> "Essendon")
Note: "works in [suburb]" or "based in [suburb]" should populate recipientSuburb, not recipientClinicName.

PATIENT:
- patientName, patientDOB (convert spoken to digits e.g. "first of the first nineteen eighty three" -> "01/01/1983")
- patientPhone (convert spoken to numeric e.g. "zero four three nine..." -> "0439309140")

BODY:
- body (main clinical content only, remove meta-instructions like "send a letter to" or "tell Peter that", remove filler words like "uh", "um")

Dictated text: "${text}"

Return ONLY a single flat JSON object with no nested objects, no explanation.`
      }]
    });

    const content = message.content[0].text;
    try {
      const raw = JSON.parse(content.replace(/```json|```/g, "").trim());
      const fields = {
        ...(raw.sender || {}),
        ...(raw.recipient || {}),
        ...(raw.patient || {}),
        ...(typeof raw.body === "string" ? { body: raw.body } : {}),
        ...(!raw.sender && !raw.recipient && !raw.patient ? raw : {}),
      };
      res.json({ success: true, fields });
    } catch {
      res.json({ success: true, fields: { body: text } });
    }
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

aiRouter.get("/sender-lookup", async (req, res) => {
  try {
    let email;
    if (req.session && req.session.userId) {
      const userResult = await db.query("SELECT * FROM users WHERE user_id = $1", [req.session.userId]);
      email = userResult.rows[0]?.email;
    }
    if (!email && req.query.email) {
      email = req.query.email;
    }
    if (!email) return res.json({ success: false, error: "No email provided" });

    const matchResult = await db.query(
      "SELECT prac_id FROM contact_details WHERE practitioner_email = $1",
      [email]
    );
    if (matchResult.rows.length === 0) return res.json({ success: false, error: "No practitioner match found" });

    const practResult = await db.query(
      "SELECT * FROM practitioner WHERE prac_id = $1",
      [matchResult.rows[0].prac_id]
    );
    res.json({ success: true, practitioner: practResult.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== FIREBASE AUTH ROUTES ====================
const firebaseAuthRouter = express.Router();

async function initFirebaseUsersTable() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS firebase_users (
      user_id         SERIAL PRIMARY KEY,
      firebase_uid    TEXT UNIQUE NOT NULL,
      account_no      TEXT UNIQUE NOT NULL,
      username        TEXT UNIQUE NOT NULL,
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
      signature_image TEXT,
      status          TEXT NOT NULL DEFAULT 'approved',
      created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}
initFirebaseUsersTable().catch(err => console.error("❌ firebase_users table init failed:", err));

// Generate account_no for firebase_users (fb prefix)
async function generateFirebaseAccountNo() {
  const result = await db.query("SELECT account_no FROM firebase_users ORDER BY account_no DESC LIMIT 1");
  if (result.rows.length === 0) return "FBU001";
  const last = result.rows[0].account_no.replace("FBU", "");
  const num = parseInt(last) + 1;
  return `FBU${String(num).padStart(3, "0")}`;
}

// POST /api/firebase-auth/sync-user — called after Firebase sign up
firebaseAuthRouter.post("/sync-user", async (req, res) => {
  const { firebase_uid, email, first_name, last_name } = req.body;
  if (!firebase_uid || !email) {
    return res.status(400).json({ success: false, error: "firebase_uid and email are required." });
  }
  try {
    // Idempotent: return existing record if already synced
    const existing = await db.query("SELECT * FROM firebase_users WHERE firebase_uid = $1", [firebase_uid]);
    if (existing.rows.length > 0) {
      const { password_hash: _ph, ...safeUser } = existing.rows[0];
      return res.json({ success: true, user: safeUser });
    }
    const account_no = await generateFirebaseAccountNo();
    const result = await db.query(`
      INSERT INTO firebase_users
        (firebase_uid, account_no, username, first_name, last_name, email)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `, [firebase_uid, account_no, email, first_name || "", last_name || "", email]);
    res.json({ success: true, user: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/firebase-auth/login — called after Firebase sign in (POC, no token verification)
firebaseAuthRouter.post("/login", async (req, res) => {
  const { firebase_uid } = req.body;
  if (!firebase_uid) {
    return res.status(400).json({ success: false, error: "firebase_uid is required." });
  }
  try {
    const result = await db.query("SELECT * FROM firebase_users WHERE firebase_uid = $1", [firebase_uid]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: "No profile found. Please sign up first." });
    }
    res.json({ success: true, user: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/firebase-auth/me — fetch own profile from token (no uid param needed)
firebaseAuthRouter.get("/me", requireFirebaseAuth, async (req, res) => {
  try {
    const result = await db.query(
      "SELECT * FROM firebase_users WHERE firebase_uid = $1",
      [req.user.firebase_uid]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: "Profile not found." });
    }
    res.json({ success: true, user: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/firebase-auth/profile/:firebase_uid — fetch own profile (requires Firebase token)
firebaseAuthRouter.get("/profile/:firebase_uid", requireFirebaseAuth, async (req, res) => {
  const { firebase_uid } = req.params;
  if (req.user.firebase_uid !== firebase_uid) {
    return res.status(403).json({ success: false, error: "Forbidden." });
  }
  try {
    const result = await db.query("SELECT * FROM firebase_users WHERE firebase_uid = $1", [firebase_uid]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: "Profile not found." });
    }
    res.json({ success: true, user: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// PUT /api/firebase-auth/update-profile — update own profile in firebase_users (requires Firebase token)
// Note: password is managed by Firebase Auth only — never stored here.
// Email updates are accepted only when explicitly passed (e.g. post-verification sync).
firebaseAuthRouter.put("/update-profile", requireFirebaseAuth, async (req, res) => {
  const {
    salutation, first_name, last_name, phone,
    post_nominals, speciality, ahpra_number, provider_number,
    clinic_name, address_line1, address_line2,
    email, // optional — only set when syncing after Firebase email verification
  } = req.body;
  try {
    // Build update: use direct assignment so users can clear optional fields.
    // email is only updated when explicitly provided (post-verification sync).
    const updateResult = await db.query(`
      UPDATE firebase_users SET
        salutation      = $1,
        first_name      = $2,
        last_name       = $3,
        phone           = $4,
        post_nominals   = $5,
        speciality      = $6,
        ahpra_number    = $7,
        provider_number = $8,
        clinic_name     = $9,
        address_line1   = $10,
        address_line2   = $11
        ${email !== undefined ? ", email = $13" : ""}
      WHERE firebase_uid = $12
      RETURNING *
    `, email !== undefined
      ? [salutation || null, first_name || null, last_name || null,
         phone || null, post_nominals || null, speciality || null,
         ahpra_number || null, provider_number || null, clinic_name || null,
         address_line1 || null, address_line2 || null,
         req.user.firebase_uid, email || null]
      : [salutation || null, first_name || null, last_name || null,
         phone || null, post_nominals || null, speciality || null,
         ahpra_number || null, provider_number || null, clinic_name || null,
         address_line1 || null, address_line2 || null,
         req.user.firebase_uid]
    );
    res.json({ success: true, user: updateResult.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/firebase-auth/sync-all-users — Admin utility: sync all Firebase Auth users to firebase_users table
firebaseAuthRouter.post("/sync-all-users", requireFirebaseAuth, async (req, res) => {
  // Only admins may call this
  try {
    const callerRow = await db.query(
      "SELECT role FROM firebase_users WHERE firebase_uid = $1",
      [req.user.firebase_uid]
    );
    if (callerRow.rows.length === 0 || callerRow.rows[0].role !== "Admin") {
      return res.status(403).json({ success: false, error: "Admin access required." });
    }
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }

  try {
    const admin = require("firebase-admin");
    let nextPageToken;
    let synced = 0;
    let skipped = 0;

    do {
      const listResult = await admin.auth().listUsers(1000, nextPageToken);
      for (const firebaseUser of listResult.users) {
        const existing = await db.query(
          "SELECT user_id FROM firebase_users WHERE firebase_uid = $1",
          [firebaseUser.uid]
        );
        if (existing.rows.length > 0) {
          skipped++;
          continue;
        }
        const account_no = await generateFirebaseAccountNo();
        // Extract name parts from displayName if available
        const displayName = firebaseUser.displayName || "";
        const nameParts = displayName.split(" ");
        const first_name = nameParts[0] || "";
        const last_name = nameParts.slice(1).join(" ") || "";
        await db.query(
          `INSERT INTO firebase_users (firebase_uid, account_no, username, email, first_name, last_name)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (firebase_uid) DO NOTHING`,
          [firebaseUser.uid, account_no, firebaseUser.email || firebaseUser.uid,
           firebaseUser.email || null, first_name, last_name]
        );
        synced++;
      }
      nextPageToken = listResult.pageToken;
    } while (nextPageToken);

    res.json({ success: true, synced, skipped, total: synced + skipped });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/firebase-auth/signature — save signature image for firebase user (requires Firebase token)
firebaseAuthRouter.post("/signature", requireFirebaseAuth, async (req, res) => {
  const { signature_image } = req.body;
  if (!signature_image || !signature_image.startsWith("data:image/")) {
    return res.status(400).json({ success: false, error: "Invalid signature data." });
  }
  try {
    await db.query(
      "UPDATE firebase_users SET signature_image = $1 WHERE firebase_uid = $2",
      [signature_image, req.user.firebase_uid]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== EMAIL ROUTE ====================
const emailRouter = express.Router();

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: parseInt(process.env.EMAIL_PORT),
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

emailRouter.post("/send", async (req, res) => {
  try {
    const { to, cc, subject, html, screenshotAttachments } = req.body;
    if (!to) return res.status(400).json({ success: false, error: "Recipient email (to) is required" });

    const attachments = (screenshotAttachments || []).map(a => ({
      filename: a.filename,
      content: a.content,
      encoding: "base64",
      contentType: a.contentType || "image/png",
    }));

    await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to,
      cc: cc || undefined,
      subject: subject || "Referral Letter",
      html: html || "<p>Please find the referral letter attached.</p>",
      attachments,
    });

    res.json({ success: true, message: "Email sent successfully" });
  } catch (error) {
    console.error("Email send error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== MIGRATION ROUTE ====================
const migrateRouter = express.Router();
migrateRouter.get("/run", async (req, res) => {
  const secret = req.query.secret;
  if (secret !== process.env.MIGRATE_SECRET) {
    return res.status(403).json({ error: "Forbidden" });
  }
  res.json({ success: true, message: "No pending migrations." });
});

// ==================== MOUNT ROUTERS ====================
const { router: screenshotsRouter, setupScreenshotWatcher } = require("./routes/screenshots");

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "Moderate API is running (PostgreSQL)",
    version: "3.0",
    timestamp: new Date().toISOString()
  });
});

app.use("/api/practitioners", practitionersRouter);
app.use("/api/practices", practicesRouter);
app.use("/api/search", searchRouter);
app.use("/api/utils", utilityRouter);
app.use("/api/email", emailRouter);
app.use("/api/ai", aiRouter);
app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api/screenshots", screenshotsRouter);
app.use("/api/migrate", migrateRouter);
app.use("/api/firebase-auth", firebaseAuthRouter);

// Error handling
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, error: "Internal server error", message: err.message });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, error: "Route not found", path: req.path });
});

const http = require("http");
const { WebSocketServer } = require("ws");

const server = http.createServer(app);
const wss = new WebSocketServer({ server });
setupScreenshotWatcher(wss);

// Initialise DB then start server
initUsersTable().then(() => {
  server.listen(PORT, () => {
    console.log(`✅ REST API running on http://localhost:${PORT} (PostgreSQL)`);
  });
}).catch(err => {
  console.error("Failed to initialise database:", err);
  process.exit(1);
});

process.on('uncaughtException', (err) => console.error('UNCAUGHT:', err));

module.exports = app;
