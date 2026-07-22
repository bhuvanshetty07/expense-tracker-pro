// server.js
// This is the main entry file for the backend.
// It starts the Express application, loads environment variables,
// connects to Firebase, and registers all routes.

const express = require("express");
const path = require("path");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config/db");
const routes = require("./routes");
const errorHandler = require("./middleware/errorHandler");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/config.js", (_req, res) => {
  const firebaseConfig = {
    apiKey: process.env.FIREBASE_API_KEY || "",
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || `${process.env.FIREBASE_PROJECT_ID || "expense-tracker-pro"}.firebaseapp.com`,
    projectId: process.env.FIREBASE_PROJECT_ID || "expense-tracker-pro",
    appId: process.env.FIREBASE_APP_ID || "",
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "",
    measurementId: process.env.FIREBASE_MEASUREMENT_ID || "",
  };

  res.type("application/javascript");
  res.send(`window.__FIREBASE_CONFIG__ = ${JSON.stringify(firebaseConfig)};`);
});

app.use(express.static(path.join(__dirname, "public")));
app.use("/", routes);

app.get(/^(?!\/api|\/auth|\/expenses|\/health).*/, (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

if (require.main === module) {
  startServer().catch((err) => {
    console.error("Server startup failed:", err.message);
    process.exit(1);
  });
}

module.exports = { app, startServer };
