// utils/inMemoryStore.js
// A lightweight in-memory data store used when MongoDB is unavailable.
// This keeps the API usable in local development while preserving the same data shape.

const store = {
  users: [],
  expenses: [],
};

let userCounter = 1;
let expenseCounter = 1;

const createUser = (userData) => {
  const user = {
    _id: `user-${userCounter++}`,
    ...userData,
  };
  store.users.push(user);
  return user;
};

const findUserByEmail = (email) => {
  return store.users.find((user) => user.email === email) || null;
};

const findUserById = (id) => {
  return store.users.find((user) => user._id === id) || null;
};

const createExpense = (expenseData) => {
  const expense = {
    _id: `expense-${expenseCounter++}`,
    ...expenseData,
  };
  store.expenses.push(expense);
  return expense;
};

const getExpensesForUser = (userId) => {
  return store.expenses
    .filter((expense) => expense.user === userId)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
};

const getExpenseByIdForUser = (expenseId, userId) => {
  return store.expenses.find((expense) => expense._id === expenseId && expense.user === userId) || null;
};

const updateExpenseById = (expenseId, userId, updateData) => {
  const expense = getExpenseByIdForUser(expenseId, userId);
  if (!expense) return null;

  Object.assign(expense, updateData);
  return expense;
};

const deleteExpenseById = (expenseId, userId) => {
  const index = store.expenses.findIndex((expense) => expense._id === expenseId && expense.user === userId);
  if (index === -1) return false;

  store.expenses.splice(index, 1);
  return true;
};

const getExpensesByCategoryForUser = (userId, category) => {
  return store.expenses
    .filter((expense) => expense.user === userId && expense.category === category)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
};

const getMonthlySummaryForUser = (userId, month, year) => {
  const startDate = new Date(Number(year), Number(month) - 1, 1);
  const endDate = new Date(Number(year), Number(month), 1);

  const filtered = store.expenses.filter((expense) => {
    const expenseDate = new Date(expense.date);
    return expense.user === userId && expenseDate >= startDate && expenseDate < endDate;
  });

  const summary = filtered.reduce((acc, expense) => {
    const entry = acc.find((item) => item._id === expense.category);
    if (!entry) {
      acc.push({ _id: expense.category, total: Number(expense.amount), count: 1 });
    } else {
      entry.total += Number(expense.amount);
      entry.count += 1;
    }
    return acc;
  }, []);

  const totalAmount = filtered.reduce((sum, expense) => sum + Number(expense.amount), 0);

  return {
    month: Number(month),
    year: Number(year),
    totalAmount,
    categories: summary.sort((a, b) => b.total - a.total),
  };
};

module.exports = {
  createUser,
  findUserByEmail,
  findUserById,
  createExpense,
  getExpensesForUser,
  getExpenseByIdForUser,
  updateExpenseById,
  deleteExpenseById,
  getExpensesByCategoryForUser,
  getMonthlySummaryForUser,
};
