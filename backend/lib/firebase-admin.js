const admin = require("firebase-admin");

// Firebase Admin SDK initialisation
// Required environment variables in backend/.env:
//   FIREBASE_PROJECT_ID    = dental-ref-writer
//   FIREBASE_CLIENT_EMAIL  = (from Firebase console → Project settings → Service accounts → Generate new private key)
//   FIREBASE_PRIVATE_KEY   = (from the downloaded JSON, paste the full private_key value including -----BEGIN...-----)
//
// If credentials are not yet configured, token verification will throw and
// requireFirebaseAuth middleware will return 401.

let initialised = false;

if (!admin.apps.length) {
  try {
    const projectId = process.env.FIREBASE_PROJECT_ID || "dental-ref-writer";
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const rawKey = process.env.FIREBASE_PRIVATE_KEY;

    if (clientEmail && rawKey) {
      admin.initializeApp({
        credential: admin.credential.cert({
          project_id: projectId,
          client_email: clientEmail,
          private_key: rawKey.replace(/\\n/g, "\n"),
        }),
      });
      initialised = true;
      console.log("✅ Firebase Admin SDK initialised");
    } else {
      // Fallback: application default credentials (works on Google Cloud / with GOOGLE_APPLICATION_CREDENTIALS env var)
      admin.initializeApp({ projectId });
      initialised = true;
      console.log("✅ Firebase Admin SDK initialised (application default credentials)");
    }
  } catch (err) {
    console.error("⚠️  Firebase Admin SDK init failed:", err.message);
    console.error("    Set FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY in backend/.env");
  }
}

/**
 * Verify a Firebase ID token string.
 * Returns the decoded token payload (includes uid, email, etc.).
 * Throws if the token is invalid or expired.
 */
async function verifyFirebaseToken(token) {
  if (!initialised || !admin.apps.length) {
    throw new Error("Firebase Admin SDK is not initialised. Check backend/.env credentials.");
  }
  return admin.auth().verifyIdToken(token);
}

module.exports = { verifyFirebaseToken };
