// controllers/expenseController.js
// Handles CRUD operations for expenses, activity logging, and insights.

const asyncHandler = require("../utils/asyncHandler");
const Expense = require("../models/Expense");
const ActivityLog = require("../models/ActivityLog");

const logActivity = (userId, action, expense) =>
  ActivityLog.create({
    user: userId,
    action,
    expenseTitle: expense.title,
    amount: expense.amount,
    category: expense.category,
  });

const createExpense = asyncHandler(async (req, res) => {
  const { title, amount, category, description, date } = req.body;

  if (!title || !amount || !category) {
    return res.status(400).json({ message: "Please provide title, amount, and category" });
  }

  const expense = await Expense.create({
    user: req.user._id,
    title,
    amount,
    category,
    description,
    date: date || Date.now(),
  });

  await logActivity(req.user._id, "created", expense);
  res.status(201).json(expense);
});

const getExpenses = asyncHandler(async (req, res) => {
  const expenses = await Expense.find({ user: req.user._id }).sort({ date: -1 });
  res.json(expenses);
});

const getExpenseById = asyncHandler(async (req, res) => {
  const expense = await Expense.findOne({ _id: req.params.id, user: req.user._id });
  if (!expense) return res.status(404).json({ message: "Expense not found" });
  res.json(expense);
});

const updateExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findOne({ _id: req.params.id, user: req.user._id });
  if (!expense) return res.status(404).json({ message: "Expense not found" });

  Object.assign(expense, req.body);
  await expense.save();
  await logActivity(req.user._id, "updated", expense);

  res.json(expense);
});

const deleteExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findOne({ _id: req.params.id, user: req.user._id });
  if (!expense) return res.status(404).json({ message: "Expense not found" });

  await expense.deleteOne();
  await logActivity(req.user._id, "deleted", expense);

  res.json({ message: "Expense removed" });
});

const getExpensesByCategory = asyncHandler(async (req, res) => {
  const expenses = await Expense.find({ user: req.user._id, category: req.params.category }).sort({ date: -1 });
  res.json(expenses);
});

const getMonthlySummary = asyncHandler(async (req, res) => {
  const { month, year } = req.query;
  if (!month || !year) {
    return res.status(400).json({ message: "Please provide month and year" });
  }

  const start = new Date(Number(year), Number(month) - 1, 1);
  const end = new Date(Number(year), Number(month), 1);

  const expenses = await Expense.find({ user: req.user._id, date: { $gte: start, $lt: end } });
  const total = expenses.reduce((sum, e) => sum + e.amount, 0);

  res.json({ month, year, total, count: expenses.length });
});

// --- Activity log ---
const getActivityLogs = asyncHandler(async (req, res) => {
  const logs = await ActivityLog.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30);
  res.json(logs);
});

// --- Money-saving suggestions ---
const getSavingSuggestions = asyncHandler(async (req, res) => {
  const now = new Date();
  const startThis = new Date(now.getFullYear(), now.getMonth(), 1);
  const startLast = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [thisMonth, lastMonth] = await Promise.all([
    Expense.find({ user: req.user._id, date: { $gte: startThis } }),
    Expense.find({ user: req.user._id, date: { $gte: startLast, $lt: startThis } }),
  ]);

  const sumByCategory = (expenses) =>
    expenses.reduce((acc, e) => {
      acc[e.category] = (acc[e.category] || 0) + e.amount;
      return acc;
    }, {});

  const thisTotals = sumByCategory(thisMonth);
  const lastTotals = sumByCategory(lastMonth);
  const totalThisMonth = Object.values(thisTotals).reduce((a, b) => a + b, 0);

  const suggestions = [];

  Object.entries(thisTotals).forEach(([category, amount]) => {
    const previous = lastTotals[category];
    if (previous && amount > previous * 1.2) {
      const pct = Math.round(((amount - previous) / previous) * 100);
      suggestions.push({
        type: "increase",
        message: `Your ${category} spending is up ${pct}% vs last month (₹${amount.toFixed(2)} vs ₹${previous.toFixed(2)}). Consider setting a category budget.`,
      });
    }
  });

  Object.entries(thisTotals).forEach(([category, amount]) => {
    if (totalThisMonth > 0 && amount / totalThisMonth > 0.4) {
      const pct = Math.round((amount / totalThisMonth) * 100);
      suggestions.push({
        type: "concentration",
        message: `${category} makes up ${pct}% of this month's spending. Diversifying or capping this category could improve your savings rate.`,
      });
    }
  });

  if (thisMonth.length === 0) {
    suggestions.push({
      type: "info",
      message: "No expenses logged yet this month — add entries regularly to get personalized savings tips.",
    });
  }

  if (suggestions.length === 0) {
    suggestions.push({
      type: "positive",
      message: "Your spending looks stable compared to last month. Keep it up!",
    });
  }

  res.json(suggestions);
});

module.exports = {
  createExpense,
  getExpenses,
  getExpenseById,
  updateExpense,
  deleteExpense,
  getExpensesByCategory,
  getMonthlySummary,
  getActivityLogs,
  getSavingSuggestions,
};
