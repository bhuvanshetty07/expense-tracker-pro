// config/db.js
// Initialize Firebase Admin so the app can use Firestore without MongoDB.

const admin = require("firebase-admin");

let cachedConnection = null;

const connectDB = async () => {
  if (cachedConnection) {
    return cachedConnection;
  }

  try {
    const hasApp = admin.apps && admin.apps.length > 0;
    if (!hasApp) {
      const projectId = process.env.FIREBASE_PROJECT_ID || "expense-tracker-pro";
      const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
        ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
        : null;

      if (serviceAccount) {
        admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
          projectId,
        });
      } else {
        admin.initializeApp({ projectId });
      }
    }

    cachedConnection = { connected: true, provider: "firebase" };
    console.log("Firebase Admin initialized successfully");
    return cachedConnection;
  } catch (error) {
    console.warn("Firebase initialization failed:", error.message);
    cachedConnection = { connected: false, provider: "firebase-fallback" };
    return cachedConnection;
  }
};

module.exports = connectDB;
