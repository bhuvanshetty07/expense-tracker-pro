// controllers/healthController.js
// Simple health check endpoint for the backend.

const getHealthMessage = (req, res) => {
  res.json({ status: "ok", message: "Expense Tracker Pro API is running" });
};

module.exports = { getHealthMessage };
