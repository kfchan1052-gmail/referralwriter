
// ========================================
// OPTION 2 - MODERATE API (PORT 3003)
// Branch: option2
// Features: Pagination, Routing, Logging
// ========================================


const express = require("express");
const cors = require("cors");
const Database = require("better-sqlite3");
const fs = require("fs");
const multer = require("multer");
const upload = multer({ dest: "/tmp/" });
const path = require("path");
const nodemailer = require("nodemailer");
const Anthropic = require("@anthropic-ai/sdk");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const SQLiteStore = require("connect-sqlite3")(session);
require("dotenv").config();

const app = express();
const PORT = 3003;

// Middleware
app.use(cors({ origin: ["http://localhost:3000", "http://localhost:3001", "http://localhost:3002", "https://referralwriter-api-production.up.railway.app"], credentials: true }));
app.use(express.json());
app.use('/public', express.static(path.join(__dirname, 'public')));
app.use(session({
  store: new SQLiteStore({ db: "sessions.db", dir: "./db" }),
  secret: process.env.SESSION_SECRET || "referralwriter-secret-key",
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, httpOnly: true, maxAge: 8 * 60 * 60 * 1000 } // 8 hours
}));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Database connection
const DB_FILE = path.join(__dirname, "./db/app.db");
const db = new Database(DB_FILE);

const relaxedRecommendation = require("./functions/relaxedRecommendation.js");

// ==================== ROUTE MODULES ====================

// Practitioners Routes
const practitionersRouter = express.Router();

practitionersRouter.get("/", (req, res) => {
  try {
    const { 
      speciality, 
      suburb, 
      first_name,
      last_name,
      limit = 50,
      offset = 0
    } = req.query;
    
    let sql = `
      SELECT DISTINCT 
        p.prac_id,
        p.first_name,
        p.last_name,
        p.salutation,
        p.speciality,
        p.ahpra_no
      FROM practitioner p
    `;
    
    const whereClauses = [];
    const params = [];
    let joinAdded = false;
    
    if (suburb) {
      sql += ` JOIN contact_details c ON p.prac_id = c.prac_id
               JOIN practice pr ON c.practice_id = pr.practice_id`;
      joinAdded = true;
    }
    
    if (speciality) {
      whereClauses.push("p.speciality LIKE ?");
      params.push(`%${speciality}%`);
    }
    
    if (first_name) {
      whereClauses.push("p.first_name LIKE ?");
      params.push(`%${first_name}%`);
    }
    
    if (last_name) {
      whereClauses.push("p.last_name LIKE ?");
      params.push(`%${last_name}%`);
    }
    
    if (suburb && joinAdded) {
      whereClauses.push("pr.suburb LIKE ?");
      params.push(`%${suburb}%`);
    }
    
    if (whereClauses.length > 0) {
      sql += ` WHERE ${whereClauses.join(" AND ")}`;
    }
    
    sql += ` ORDER BY p.last_name, p.first_name LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));
    
    const practitioners = db.prepare(sql).all(params);
    
    // Get total count for pagination
    let countSql = `SELECT COUNT(DISTINCT p.prac_id) as total FROM practitioner p`;
    if (joinAdded) {
      countSql += ` JOIN contact_details c ON p.prac_id = c.prac_id
                    JOIN practice pr ON c.practice_id = pr.practice_id`;
    }
    if (whereClauses.length > 0) {
      countSql += ` WHERE ${whereClauses.join(" AND ")}`;
    }
    
    const countParams = params.slice(0, -2); // Remove limit and offset
    const { total } = db.prepare(countSql).get(countParams);
    
    res.json({ 
      success: true, 
      count: practitioners.length,
      total: total,
      offset: parseInt(offset),
      limit: parseInt(limit),
      data: practitioners 
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

practitionersRouter.get("/:id", (req, res) => {
  try {
    const { id } = req.params;
    
    const practitioner = db.prepare(`
      SELECT * FROM practitioner WHERE prac_id = ?
    `).get(id);
    
    if (!practitioner) {
      return res.status(404).json({ 
        success: false, 
        error: "Practitioner not found" 
      });
    }
    
    const practices = db.prepare(`
      SELECT 
        pr.*,
        c.practitioner_email,
        c.practitioner_phone_no
      FROM contact_details c
      JOIN practice pr ON c.practice_id = pr.practice_id
      WHERE c.prac_id = ?
    `).all(id);
    
    res.json({ 
      success: true, 
      data: {
        ...practitioner,
        practices: practices
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Practices Routes
const practicesRouter = express.Router();

practicesRouter.get("/", (req, res) => {
  try {
    const { 
      suburb, 
      postcode, 
      practice_name,
      limit = 50,
      offset = 0
    } = req.query;
    
    let sql = "SELECT * FROM practice WHERE 1=1";
    const params = [];
    
    if (suburb) {
      sql += " AND suburb LIKE ?";
      params.push(`%${suburb}%`);
    }
    
    if (postcode) {
      sql += " AND post_code = ?";
      params.push(postcode);
    }
    
    if (practice_name) {
      sql += " AND practice_name LIKE ?";
      params.push(`%${practice_name}%`);
    }
    
    sql += " ORDER BY practice_name LIMIT ? OFFSET ?";
    params.push(parseInt(limit), parseInt(offset));
    
    const practices = db.prepare(sql).all(params);
    
    // Get total count
    let countSql = "SELECT COUNT(*) as total FROM practice WHERE 1=1";
    const countParams = [];
    
    if (suburb) {
      countSql += " AND suburb LIKE ?";
      countParams.push(`%${suburb}%`);
    }
    if (postcode) {
      countSql += " AND post_code = ?";
      countParams.push(postcode);
    }
    if (practice_name) {
      countSql += " AND practice_name LIKE ?";
      countParams.push(`%${practice_name}%`);
    }
    
    const { total } = db.prepare(countSql).get(countParams);
    
    res.json({ 
      success: true, 
      count: practices.length,
      total: total,
      offset: parseInt(offset),
      limit: parseInt(limit),
      data: practices 
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

practicesRouter.get("/:id", (req, res) => {
  try {
    const { id } = req.params;
    
    const practice = db.prepare(`
      SELECT * FROM practice WHERE practice_id = ?
    `).get(id);
    
    if (!practice) {
      return res.status(404).json({ 
        success: false, 
        error: "Practice not found" 
      });
    }
    
    const practitioners = db.prepare(`
      SELECT 
        p.*,
        c.practitioner_email,
        c.practitioner_phone_no
      FROM contact_details c
      JOIN practitioner p ON c.prac_id = p.prac_id
      WHERE c.practice_id = ?
    `).all(id);
    
    res.json({ 
      success: true, 
      data: {
        ...practice,
        practitioners: practitioners
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Search Routes
const searchRouter = express.Router();

searchRouter.post("/recommend", (req, res) => {
  try {
    const params = req.body;
    const limit = req.body.limit || 10;
    const result = relaxedRecommendation(db, params, limit);
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

searchRouter.get("/quick", (req, res) => {
  try {
    const { q, type = "all", limit = 10 } = req.query;
    
    if (!q || q.length < 2) {
      return res.json({ success: true, data: { practitioners: [], practices: [] } });
    }
    
    const results = {
      practitioners: [],
      practices: []
    };
    
    if (type === "all" || type === "practitioners") {
      results.practitioners = db.prepare(`
        SELECT 
          prac_id as id,
          first_name || ' ' || last_name as name,
          speciality,
          'practitioner' as type
        FROM practitioner
        WHERE 
          first_name LIKE ? OR 
          last_name LIKE ? OR 
          speciality LIKE ?
        LIMIT ?
      `).all(`%${q}%`, `%${q}%`, `%${q}%`, parseInt(limit));
    }
    
    if (type === "all" || type === "practices") {
      results.practices = db.prepare(`
        SELECT 
          practice_id as id,
          practice_name as name,
          suburb,
          'practice' as type
        FROM practice
        WHERE 
          practice_name LIKE ? OR 
          suburb LIKE ?
        LIMIT ?
      `).all(`%${q}%`, `%${q}%`, parseInt(limit));
    }
    
    res.json({ success: true, data: results });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

searchRouter.get("/advanced", (req, res) => {
  try {
    const {
      first_name,
      last_name,
      speciality,
      practice_name,
      suburb,
      postcode,
      street_name,
      limit = 20
    } = req.query;
    
    let sql = `
      SELECT 
        p.prac_id,
        p.first_name,
        p.last_name,
        p.salutation,
        p.speciality,
        p.ahpra_no,
        pr.practice_id,
        pr.practice_name,
        pr.street_no,
        pr.street_name,
        pr.suburb,
        pr.post_code,
        c.practitioner_email,
        c.practitioner_phone_no
      FROM contact_details c
      JOIN practitioner p ON p.prac_id = c.prac_id
      JOIN practice pr ON pr.practice_id = c.practice_id
      WHERE 1=1
    `;
    
    const params = [];
    
    if (first_name) {
      sql += " AND p.first_name LIKE ?";
      params.push(`%${first_name}%`);
    }
    if (last_name) {
      sql += " AND p.last_name LIKE ?";
      params.push(`%${last_name}%`);
    }
    if (speciality) {
      sql += " AND p.speciality LIKE ?";
      params.push(`%${speciality}%`);
    }
    if (practice_name) {
      sql += " AND pr.practice_name LIKE ?";
      params.push(`%${practice_name}%`);
    }
    if (suburb) {
      sql += " AND pr.suburb LIKE ?";
      params.push(`%${suburb}%`);
    }
    if (postcode) {
      sql += " AND pr.post_code = ?";
      params.push(postcode);
    }
    if (street_name) {
      sql += " AND pr.street_name LIKE ?";
      params.push(`%${street_name}%`);
    }
    
    sql += " LIMIT ?";
    params.push(parseInt(limit));
    
    const results = db.prepare(sql).all(params);
    
    res.json({ success: true, count: results.length, data: results });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Utility Routes
const utilityRouter = express.Router();

utilityRouter.get("/specialities", (req, res) => {
  try {
    const specialities = db.prepare(`
      SELECT DISTINCT speciality, COUNT(*) as count
      FROM practitioner 
      WHERE speciality IS NOT NULL 
      GROUP BY speciality
      ORDER BY speciality
    `).all();
    
    res.json({ 
      success: true, 
      data: specialities
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

utilityRouter.get("/suburbs", (req, res) => {
  try {
    const suburbs = db.prepare(`
      SELECT DISTINCT suburb, COUNT(*) as count
      FROM practice 
      WHERE suburb IS NOT NULL 
      GROUP BY suburb
      ORDER BY suburb
    `).all();
    
    res.json({ 
      success: true, 
      data: suburbs
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

utilityRouter.get("/postcodes", (req, res) => {
  try {
    const postcodes = db.prepare(`
      SELECT DISTINCT post_code, suburb, COUNT(*) as count
      FROM practice 
      WHERE post_code IS NOT NULL 
      GROUP BY post_code, suburb
      ORDER BY post_code
    `).all();
    
    res.json({ 
      success: true, 
      data: postcodes
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

utilityRouter.get("/stats", (req, res) => {
  try {
    const stats = {
      total_practitioners: db.prepare("SELECT COUNT(*) as count FROM practitioner").get().count,
      total_practices: db.prepare("SELECT COUNT(*) as count FROM practice").get().count,
      total_contacts: db.prepare("SELECT COUNT(*) as count FROM contact_details").get().count,
      unique_specialities: db.prepare("SELECT COUNT(DISTINCT speciality) as count FROM practitioner").get().count,
      unique_suburbs: db.prepare("SELECT COUNT(DISTINCT suburb) as count FROM practice").get().count
    };
    
    res.json({ success: true, data: stats });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== AUTH SETUP ====================

// Initialize users table and seed admin
function initUsersTable() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      user_id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_no TEXT UNIQUE NOT NULL,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Doctor',
      first_name TEXT,
      last_name TEXT,
      salutation TEXT DEFAULT 'Dr',
      post_nominals TEXT,
      speciality TEXT,
      clinic_name TEXT,
      address_line1 TEXT,
      address_line2 TEXT,
      phone TEXT,
      email TEXT,
      provider_number TEXT,
      ahpra_number TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Seed default admin if no users exist
  const count = db.prepare("SELECT COUNT(*) as c FROM users").get().c;
  if (count === 0) {
    const hash = bcrypt.hashSync("admin123", 10);
    db.prepare(`
      INSERT INTO users (account_no, username, password_hash, role, first_name, last_name, salutation, clinic_name)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run("USR001", "admin", hash, "Admin", "Admin", "User", "", "ReferralWriter");
    console.log("✅ Default admin created: username=admin, password=admin123");


  }// Seed Andrew Chan
  const andrew = db.prepare("SELECT COUNT(*) as c FROM users WHERE username = ?").get("adelaidetoothremovals@gmail.comaa").c;
  if (andrew === 0) {
    db.prepare(`INSERT INTO users (account_no, username, password_hash, role, first_name, last_name, salutation, post_nominals, speciality, clinic_name, address_line1, address_line2, phone, email, provider_number) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run("USR004", "adelaidetoothremovals@gmail.comaa", "$2b$10$UWJlULGS3HkcSh3Edrk2R.if2huOSGTt1t23ZXumgBs2cY3WO4oRK", "Doctor", "Andrew", "Chan", "Dr", "BDS MD FRACDS", "Dentist / Medical Doctor", "Adelaide Tooth Removals & Dental Implants", "480 Specialist Centre", "480 North East Rd, Windsor Gardens, SA 5082", "(08) 8164 5546", "adelaidetoothremovals@gmail.comaa", "419780XK");
    console.log("✅ Andrew Chan seeded");
  }
}
initUsersTable();

// Auth middleware - protect routes
function requireAuth(req, res, next) {
  if (req.session && req.session.userId) {
    return next();
  }
  return res.status(401).json({ success: false, error: "Unauthorised. Please log in." });
}

function requireAdmin(req, res, next) {
  if (req.session && req.session.role === "Admin") {
    return next();
  }
  return res.status(403).json({ success: false, error: "Admin access required." });
}

// Generate next account number
function generateAccountNo() {
  const last = db.prepare("SELECT account_no FROM users ORDER BY user_id DESC LIMIT 1").get();
  if (!last) return "USR001";
  const num = parseInt(last.account_no.replace("USR", "")) + 1;
  return "USR" + String(num).padStart(3, "0");
}

// ==================== AUTH ROUTES ====================
const authRouter = express.Router();

authRouter.post("/login", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ success: false, error: "Username and password required." });
  }
  const user = db.prepare("SELECT * FROM users WHERE username = ?").get(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ success: false, error: "Invalid username or password." });
  }
  req.session.userId = user.user_id;
  req.session.username = user.username;
  req.session.role = user.role;
  req.session.accountNo = user.account_no;
  const { password_hash, ...safeUser } = user;
  res.json({ success: true, user: safeUser });
});

authRouter.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ success: true, message: "Logged out." });
  });
});

authRouter.get("/me", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ success: false, error: "Not logged in." });
  }
  const user = db.prepare("SELECT * FROM users WHERE user_id = ?").get(req.session.userId);
  if (!user) return res.status(404).json({ success: false, error: "User not found." });
  const { password_hash, ...safeUser } = user;
  res.json({ success: true, user: safeUser });
});

// ==================== USER MANAGEMENT ROUTES (Admin only) ====================
const usersRouter = express.Router();

usersRouter.get("/", requireAuth, requireAdmin, (req, res) => {
  const users = db.prepare("SELECT user_id, account_no, username, role, first_name, last_name, salutation, speciality, clinic_name, email, phone, created_at FROM users ORDER BY account_no").all();
  res.json({ success: true, data: users });
});

usersRouter.post("/", requireAuth, requireAdmin, (req, res) => {
  const { username, password, role, first_name, last_name, salutation, post_nominals, speciality, clinic_name, address_line1, address_line2, phone, email, provider_number, ahpra_number } = req.body;
  if (!username || !password) {
    return res.status(400).json({ success: false, error: "Username and password required." });
  }
  const existing = db.prepare("SELECT user_id FROM users WHERE username = ?").get(username);
  if (existing) {
    return res.status(409).json({ success: false, error: "Username already exists." });
  }
  const account_no = generateAccountNo();
  const password_hash = bcrypt.hashSync(password, 10);
  db.prepare(`
    INSERT INTO users (account_no, username, password_hash, role, first_name, last_name, salutation, post_nominals, speciality, clinic_name, address_line1, address_line2, phone, email, provider_number, ahpra_number)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(account_no, username, password_hash, role || "Doctor", first_name, last_name, salutation || "Dr", post_nominals, speciality, clinic_name, address_line1, address_line2, phone, email, provider_number, ahpra_number);
  res.json({ success: true, account_no, message: "User created." });
});

usersRouter.put("/:id", requireAuth, requireAdmin, (req, res) => {
  const { id } = req.params;
  const { role, first_name, last_name, salutation, post_nominals, speciality, clinic_name, address_line1, address_line2, phone, email, provider_number, ahpra_number, password } = req.body;
  const user = db.prepare("SELECT * FROM users WHERE user_id = ?").get(id);
  if (!user) return res.status(404).json({ success: false, error: "User not found." });

  if (password) {
    const hash = bcrypt.hashSync(password, 10);
    db.prepare("UPDATE users SET password_hash = ? WHERE user_id = ?").run(hash, id);
  }
  db.prepare(`
    UPDATE users SET role=?, first_name=?, last_name=?, salutation=?, post_nominals=?, speciality=?, clinic_name=?, address_line1=?, address_line2=?, phone=?, email=?, provider_number=?, ahpra_number=? WHERE user_id=?
  `).run(role, first_name, last_name, salutation, post_nominals, speciality, clinic_name, address_line1, address_line2, phone, email, provider_number, ahpra_number, id);
  res.json({ success: true, message: "User updated." });
});

usersRouter.delete("/:id", requireAuth, requireAdmin, (req, res) => {
  const { id } = req.params;
  if (parseInt(id) === req.session.userId) {
    return res.status(400).json({ success: false, error: "Cannot delete your own account." });
  }
  db.prepare("DELETE FROM users WHERE user_id = ?").run(id);
  res.json({ success: true, message: "User deleted." });
});

// ==================== AI POLISH ROUTE ====================

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const aiRouter = express.Router();

aiRouter.post("/polish", requireAuth, async (req, res) => {
  try {
    const { body } = req.body;
    if (!body || body.trim().length === 0) {
      return res.status(400).json({ success: false, error: "No text provided to polish." });
    }

    const message = await anthropic.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1024,
      messages: [
        {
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
        }
      ]
    });

    const polished = message.content[0].text;
    res.json({ success: true, polished });
  } catch (error) {
    console.error("AI polish error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});
aiRouter.post("/parse-dictation", requireAuth, async (req, res) => {
  try {
    const { text } = req.body
    if (!text?.trim()) return res.status(400).json({ success: false, error: "No text provided." })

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
- recipientSalutation, recipientFirstName, recipientLastName
- recipientSpeciality
- recipientClinicName (the name of the clinic or hospital, NOT a suburb or city name)
- recipientSuburb (the suburb or city where the recipient works, e.g. if text says "works in Essendon" → "Essendon")
Note: "works in [suburb]" or "based in [suburb]" should populate recipientSuburb, not recipientClinicName.


PATIENT:
- patientName, patientDOB (convert spoken to digits e.g. "first of the first nineteen eighty three" → "01/01/1983")
- patientPhone (convert spoken to numeric e.g. "zero four three nine..." → "0439309140")

BODY:
- body (main clinical content, remove filler words like "uh", "um")

Dictated text: "${text}"

Return ONLY a single flat JSON object with no nested objects, no explanation.`
      }]
    })

    const content = message.content[0].text
    try {
      
      
      const raw = JSON.parse(content.replace(/```json|```/g, "").trim())

// Flatten nested structure if Claude returned nested objects
const fields = {
  ...(raw.sender     || {}),
  ...(raw.recipient  || {}),
  ...(raw.patient    || {}),
  ...(typeof raw.body === "string" ? { body: raw.body } : {}),
  // Also handle already-flat responses
  ...( !raw.sender && !raw.recipient && !raw.patient ? raw : {} ),
}
      
  
      
      res.json({ success: true, fields })
    } catch {
      res.json({ success: true, fields: { body: text } })
    }
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
})

aiRouter.get("/sender-lookup", requireAuth, (req, res) => {
  try {
    const user = db.prepare("SELECT * FROM users WHERE user_id = ?").get(req.session.userId)
    if (!user?.email) return res.json({ success: false, error: "No email on user account" })

    const match = db.prepare("SELECT prac_id FROM contact_details WHERE practitioner_email = ?").get(user.email)
    if (!match) return res.json({ success: false, error: "No practitioner match found" })

    const practitioner = db.prepare("SELECT * FROM practitioner WHERE prac_id = ?").get(match.prac_id)
    res.json({ success: true, practitioner })
  } catch (error) {
    res.status(500).json({ success: false, error: error.message })
  }
})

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

    if (!to) {
      return res.status(400).json({ success: false, error: "Recipient email (to) is required" });
    }

    // Build attachments array from screenshots
    const attachments = (screenshotAttachments || []).map(a => ({
      filename: a.filename,
      content: a.content,
      encoding: "base64",
      contentType: a.contentType || "image/png",
    }))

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

// ==================== MOUNT ROUTERS ====================

const { router: screenshotsRouter, setupScreenshotWatcher } = require("./routes/screenshots");

app.get("/api/health", (req, res) => {
  res.json({ 
    status: "ok", 
    message: "Moderate API is running",
    version: "2.0",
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

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ 
    success: false, 
    error: "Internal server error",
    message: err.message 
  });
});
// TEMPORARY: Database upload endpoint - remove after use
app.post("/api/admin/upload-db", upload.single("db"), (req, res) => {
  try {
    db.close();
    fs.copyFileSync(req.file.path, DB_FILE);
    fs.unlinkSync(req.file.path);
    res.json({ success: true, message: "Database replaced." });
    setTimeout(() => process.exit(0), 500);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});


// 404 handler
app.use((req, res) => {
  res.status(404).json({ 
    success: false, 
    error: "Route not found",
    path: req.path
  });
});

const http = require("http");
const { WebSocketServer } = require("ws");

const server = http.createServer(app);
const wss = new WebSocketServer({ server });
setupScreenshotWatcher(wss);

server.listen(PORT, () => {
  console.log(`✅ Moderate REST API running on http://localhost:${PORT}`);
  console.log(`📋 API Routes:`);
  console.log(`   GET  /api/health`);
  console.log(`   GET  /api/practitioners`);
  console.log(`   GET  /api/practitioners/:id`);
  console.log(`   GET  /api/practices`);
  console.log(`   GET  /api/practices/:id`);
  console.log(`   POST /api/search/recommend`);
  console.log(`   GET  /api/search/quick`);
  console.log(`   GET  /api/search/advanced`);
  console.log(`   GET  /api/utils/specialities`);
  console.log(`   GET  /api/utils/suburbs`);
  console.log(`   GET  /api/utils/postcodes`);
  console.log(`   GET  /api/utils/stats`);
  console.log(`   GET  /api/screenshots`);
  console.log(`   WS   ws://localhost:${PORT}/ws/screenshots`);
});

process.on('uncaughtException', (err) => console.error('UNCAUGHT:', err));

module.exports = app;
