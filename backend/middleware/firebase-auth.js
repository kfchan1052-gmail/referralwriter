const { verifyFirebaseToken } = require("../lib/firebase-admin");
const db = require("../lib/db");

/**
 * Generate a unique account_no for a new firebase_users row.
 */
async function generateFirebaseAccountNo() {
  const result = await db.query(
    "SELECT account_no FROM firebase_users ORDER BY account_no DESC LIMIT 1"
  );
  if (result.rows.length === 0) return "FBU001";
  const last = result.rows[0].account_no.replace("FBU", "");
  const num = parseInt(last, 10) + 1;
  return `FBU${String(num).padStart(3, "0")}`;
}

/**
 * Express middleware that verifies a Firebase ID token from the
 * Authorization: Bearer <token> header.
 *
 * On success: attaches req.user = { firebase_uid, email } and calls next().
 * If the user exists in Firebase Auth but has no local firebase_users row,
 * a minimal row is auto-created so they are never blocked.
 * On failure: returns 401 JSON response.
 */
async function requireFirebaseAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      error: "Unauthorised. Firebase Bearer token required.",
    });
  }

  const token = authHeader.slice(7);
  try {
    const decoded = await verifyFirebaseToken(token);
    req.user = {
      firebase_uid: decoded.uid,
      email: decoded.email || null,
    };

    // Auto-create a local profile row if one does not exist yet
    try {
      const existing = await db.query(
        "SELECT user_id FROM firebase_users WHERE firebase_uid = $1",
        [decoded.uid]
      );
      if (existing.rows.length === 0) {
        const account_no = await generateFirebaseAccountNo();
        await db.query(
          `INSERT INTO firebase_users (firebase_uid, account_no, username, email)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (firebase_uid) DO NOTHING`,
          [decoded.uid, account_no, decoded.email || decoded.uid, decoded.email || null]
        );
        console.log(`✅ Auto-created firebase_users record for ${decoded.email || decoded.uid}`);
      }
    } catch (dbErr) {
      // Non-fatal — log but do not block the request
      console.error("⚠️  firebase_users auto-create failed:", dbErr.message);
    }

    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      error: "Invalid or expired Firebase token.",
    });
  }
}

module.exports = { requireFirebaseAuth };
