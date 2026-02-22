
// ========================================
// OPTION 2 - MODERATE API (PORT 3003)
// Branch: option2
// Features: Pagination, Routing, Logging
// ========================================


const express = require("express");
const cors = require("cors");
const Database = require("better-sqlite3");
const path = require("path");
const nodemailer = require("nodemailer");
require("dotenv").config();

const app = express();
const PORT = 3003;

// Middleware
app.use(cors());
app.use(express.json());
app.use('/public', express.static(path.join(__dirname, 'public')));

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

// ==================== EMAIL ROUTE ====================

const emailRouter = express.Router();

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  tls: {
    rejectUnauthorized: false
  }
});

emailRouter.post("/send", async (req, res) => {
  try {
    const { to, cc, subject, html } = req.body;

    if (!to) {
      return res.status(400).json({ success: false, error: "Recipient email (to) is required" });
    }

    await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to,
      cc: cc || undefined,
      subject: subject || "Referral Letter",
      html: html || "<p>Please find the referral letter attached.</p>",
    });

    res.json({ success: true, message: "Email sent successfully" });
  } catch (error) {
    console.error("Email send error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== MOUNT ROUTERS ====================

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

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ 
    success: false, 
    error: "Internal server error",
    message: err.message 
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ 
    success: false, 
    error: "Route not found",
    path: req.path
  });
});

app.listen(PORT, () => {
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
});

process.on('uncaughtException', (err) => console.error('UNCAUGHT:', err));
process.on('unhandledRejection', (err) => console.error('UNHANDLED:', err));

module.exports = app;
