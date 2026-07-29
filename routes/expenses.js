// routes/expenses.js
// Protected routes for expense management, activity logs, and suggestions.

const express = require("express");
const {
  createExpense,
  getExpenses,
  getExpenseById,
  updateExpense,
  deleteExpense,
  getExpensesByCategory,
  getMonthlySummary,
  getActivityLogs,
  getSavingSuggestions,
} = require("../controllers/expenseController");
const protect = require("../middleware/auth");

const router = express.Router();

router.use(protect);

router.route("/").post(createExpense).get(getExpenses);
router.get("/category/:category", getExpensesByCategory);
router.get("/summary/monthly", getMonthlySummary);
router.get("/logs", getActivityLogs);
router.get("/suggestions/savings", getSavingSuggestions);
router.route("/:id").get(getExpenseById).put(updateExpense).delete(deleteExpense);

module.exports = router;
