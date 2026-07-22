// controllers/expenseController.js
// Handles CRUD operations for expenses and summary reports using Firestore.

const asyncHandler = require("../utils/asyncHandler");
const {
  createExpense: createExpenseInStore,
  getExpensesForUser,
  getExpenseByIdForUser,
  updateExpenseById,
  deleteExpenseById,
  getExpensesByCategoryForUser,
  getMonthlySummaryForUser,
} = require("../utils/firestoreStore");

const createExpense = asyncHandler(async (req, res) => {
  const { title, amount, category, description, date } = req.body;

  if (!title || !amount || !category) {
    return res.status(400).json({ message: "Please provide title, amount, and category" });
  }

  const expense = await createExpenseInStore(req.user.uid || req.user._id, {
    title,
    amount,
    category,
    description,
    date: date || Date.now(),
  });

  res.status(201).json(expense);
});

const getExpenses = asyncHandler(async (req, res) => {
  const expenses = await getExpensesForUser(req.user.uid || req.user._id);
  res.json(expenses);
});

const getExpenseById = asyncHandler(async (req, res) => {
  const expense = await getExpenseByIdForUser(req.params.id, req.user.uid || req.user._id);

  if (!expense) {
    return res.status(404).json({ message: "Expense not found" });
  }

  res.json(expense);
});

const updateExpense = asyncHandler(async (req, res) => {
  const expense = await getExpenseByIdForUser(req.params.id, req.user.uid || req.user._id);

  if (!expense) {
    return res.status(404).json({ message: "Expense not found" });
  }

  const updatedExpense = await updateExpenseById(req.params.id, req.user.uid || req.user._id, req.body);

  res.json(updatedExpense);
});

const deleteExpense = asyncHandler(async (req, res) => {
  const expense = await getExpenseByIdForUser(req.params.id, req.user.uid || req.user._id);

  if (!expense) {
    return res.status(404).json({ message: "Expense not found" });
  }

  await deleteExpenseById(req.params.id, req.user.uid || req.user._id);
  res.json({ message: "Expense removed" });
});

const getExpensesByCategory = asyncHandler(async (req, res) => {
  const expenses = await getExpensesByCategoryForUser(req.user.uid || req.user._id, req.params.category);

  res.json(expenses);
});

const getMonthlySummary = asyncHandler(async (req, res) => {
  const { month, year } = req.query;

  if (!month || !year) {
    return res.status(400).json({ message: "Please provide month and year" });
  }

  const summary = await getMonthlySummaryForUser(req.user.uid || req.user._id, month, year);

  res.json(summary);
});

module.exports = {
  createExpense,
  getExpenses,
  getExpenseById,
  updateExpense,
  deleteExpense,
  getExpensesByCategory,
  getMonthlySummary,
};
