// routes/index.js
// This file groups the main application routes.
// It keeps route definitions separate from the server setup.

const express = require("express");
const { getHealthMessage } = require("../controllers/healthController");
const authRoutes = require("./auth");
const expenseRoutes = require("./expenses");

const router = express.Router();

// Home route for the backend health check.
router.get("/", getHealthMessage);

// Mount authentication routes under /auth.
router.use("/auth", authRoutes);

// Mount expense routes under /expenses.
router.use("/expenses", expenseRoutes);

module.exports = router;
