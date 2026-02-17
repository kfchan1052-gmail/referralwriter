// ============================================================
// OPTION 1 server.js
// Based directly on YOUR original server.js
// Lines marked ← NEW are additions. Everything else is unchanged.
// ============================================================

const relaxedRecommendation = require("./functions/relaxedRecommendation.js");
const express = require("express");
const cors = require("cors");                              // ← NEW
const Database = require("better-sqlite3");
const path = require("path");

const app = express();
app.use(cors());                                           // ← NEW: allows frontend to connect
app.use(express.json());

const DB_FILE = path.join(__dirname, "./db/app.db");
const db = new Database(DB_FILE);


// ─── YOUR ORIGINAL ENDPOINT (unchanged) ─────────────────────
app.post("/api/recommend", (req, res) => {
  const params = req.body;
  const result = relaxedRecommendation(db, params);
  res.json(result);
});


// ─── NEW ENDPOINTS (added for frontend flexibility) ──────────

// Useful to check the server is alive from the frontend
app.get("/api/health", (req, res) => {                    // ← NEW
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Browse/filter all practitioners (e.g. populate a dropdown)
app.get("/api/practitioners", (req, res) => {             // ← NEW
  try {
    const { speciality, suburb, limit = 50 } = req.query;
    let sql = `
      SELECT DISTINCT p.prac_id, p.first_name, p.last_name,
                      p.salutation, p.speciality, p.ahpra_no
      FROM practitioner p
    `;
    const whereClauses = [];
    const params = [];

    if (suburb) {
      sql += ` JOIN contact_details c ON p.prac_id = c.prac_id
               JOIN practice pr ON c.practice_id = pr.practice_id`;
      whereClauses.push("pr.suburb LIKE ?");
      params.push(`%${suburb}%`);
    }
    if (speciality) {
      whereClauses.push("p.speciality LIKE ?");
      params.push(`%${speciality}%`);
    }
    if (whereClauses.length > 0) sql += ` WHERE ${whereClauses.join(" AND ")}`;
    sql += ` LIMIT ?`;
    params.push(parseInt(limit));

    const practitioners = db.prepare(sql).all(params);
    res.json({ success: true, count: practitioners.length, data: practitioners });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get one practitioner + all their practices in one call
app.get("/api/practitioners/:id", (req, res) => {        // ← NEW
  try {
    const practitioner = db.prepare(
      `SELECT * FROM practitioner WHERE prac_id = ?`
    ).get(req.params.id);

    if (!practitioner) {
      return res.status(404).json({ success: false, error: "Practitioner not found" });
    }

    const practices = db.prepare(`
      SELECT pr.*, c.practitioner_email, c.practitioner_phone_no
      FROM contact_details c
      JOIN practice pr ON c.practice_id = pr.practice_id
      WHERE c.prac_id = ?
    `).all(req.params.id);

    res.json({ success: true, data: { ...practitioner, practices } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Browse/filter all practices (e.g. populate a dropdown)
app.get("/api/practices", (req, res) => {                // ← NEW
  try {
    const { suburb, postcode, limit = 50 } = req.query;
    let sql = "SELECT * FROM practice WHERE 1=1";
    const params = [];

    if (suburb)   { sql += " AND suburb LIKE ?";   params.push(`%${suburb}%`); }
    if (postcode) { sql += " AND post_code = ?";   params.push(postcode); }
    sql += " LIMIT ?";
    params.push(parseInt(limit));

    const practices = db.prepare(sql).all(params);
    res.json({ success: true, count: practices.length, data: practices });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get one practice + all its practitioners in one call
app.get("/api/practices/:id", (req, res) => {           // ← NEW
  try {
    const practice = db.prepare(
      `SELECT * FROM practice WHERE practice_id = ?`
    ).get(req.params.id);

    if (!practice) {
      return res.status(404).json({ success: false, error: "Practice not found" });
    }

    const practitioners = db.prepare(`
      SELECT p.*, c.practitioner_email, c.practitioner_phone_no
      FROM contact_details c
      JOIN practitioner p ON c.prac_id = p.prac_id
      WHERE c.practice_id = ?
    `).all(req.params.id);

    res.json({ success: true, data: { ...practice, practitioners } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Quick keyword search across practitioners AND practices
app.get("/api/search", (req, res) => {                   // ← NEW
  try {
    const { q, limit = 10 } = req.query;
    if (!q || q.length < 2) {
      return res.json({ success: true, data: { practitioners: [], practices: [] } });
    }

    const practitioners = db.prepare(`
      SELECT prac_id as id,
             first_name || ' ' || last_name as name,
             speciality, 'practitioner' as type
      FROM practitioner
      WHERE first_name LIKE ? OR last_name LIKE ? OR speciality LIKE ?
      LIMIT ?
    `).all(`%${q}%`, `%${q}%`, `%${q}%`, parseInt(limit));

    const practices = db.prepare(`
      SELECT practice_id as id, practice_name as name,
             suburb, 'practice' as type
      FROM practice
      WHERE practice_name LIKE ? OR suburb LIKE ?
      LIMIT ?
    `).all(`%${q}%`, `%${q}%`, parseInt(limit));

    res.json({ success: true, data: { practitioners, practices } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Useful for populating a speciality dropdown in a form
app.get("/api/specialities", (req, res) => {             // ← NEW
  try {
    const specialities = db.prepare(
      `SELECT DISTINCT speciality FROM practitioner
       WHERE speciality IS NOT NULL ORDER BY speciality`
    ).all();
    res.json({ success: true, data: specialities.map(s => s.speciality) });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Useful for populating a suburb dropdown in a form
app.get("/api/suburbs", (req, res) => {                  // ← NEW
  try {
    const suburbs = db.prepare(
      `SELECT DISTINCT suburb FROM practice
       WHERE suburb IS NOT NULL ORDER BY suburb`
    ).all();
    res.json({ success: true, data: suburbs.map(s => s.suburb) });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});


// ─── START SERVER (same as yours) ────────────────────────────
app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
  console.log("Endpoints available:");
  console.log("  POST /api/recommend       ← your original");
  console.log("  GET  /api/health");
  console.log("  GET  /api/practitioners");
  console.log("  GET  /api/practitioners/:id");
  console.log("  GET  /api/practices");
  console.log("  GET  /api/practices/:id");
  console.log("  GET  /api/search?q=...");
  console.log("  GET  /api/specialities");
  console.log("  GET  /api/suburbs");
});