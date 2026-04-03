const express = require("express")
const router = express.Router()

module.exports = (db) => {
  router.get("/run", (req, res) => {
    const secret = req.query.secret
    if (secret !== process.env.MIGRATE_SECRET) {
      return res.status(403).json({ error: "Forbidden" })
    }

    const results = []

    try {
      // Fix Peter Solder speciality
      const r1 = db.prepare(`
        UPDATE practitioner SET speciality = 'Cardiologist' WHERE prac_id = 891
      `).run()
      results.push({ migration: "Peter Solder speciality → Cardiologist", changes: r1.changes })

      res.json({ success: true, results })
    } catch (err) {
      res.status(500).json({ success: false, error: err.message })
    }
  })

  return router
}
