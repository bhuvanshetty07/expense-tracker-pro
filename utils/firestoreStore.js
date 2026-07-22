// utils/firestoreStore.js
// Firestore persistence helpers with an in-memory fallback for local development.

const admin = require("firebase-admin");

const fallbackStore = {
  users: [],
  expenses: [],
};

let expenseCounter = 1;
let firestoreDb = null;

const getFirestoreDb = () => {
  if (firestoreDb) {
    return firestoreDb;
  }

  if (!admin.apps || admin.apps.length === 0) {
    return null;
  }

  try {
    firestoreDb = admin.firestore();
    return firestoreDb;
  } catch (error) {
    console.warn("Firestore unavailable:", error.message);
    return null;
  }
};

const isFirestoreAvailable = () => Boolean(getFirestoreDb());

const serializeExpense = (expense) => {
  const data = typeof expense.data === "function" ? expense.data() : expense;
  const dateValue = data.date
    ? data.date.toDate
      ? data.date.toDate().toISOString()
      : new Date(data.date).toISOString()
    : new Date().toISOString();

  return {
    _id: expense.id || data._id || data.id,
    id: expense.id || data._id || data.id,
    user: data.userId || data.user || "",
    title: data.title || "",
    amount: Number(data.amount || 0),
    category: data.category || "",
    description: data.description || "",
    date: dateValue,
  };
};

const createUserProfile = async (uid, profileData) => {
  const db = getFirestoreDb();
  const profile = {
    uid,
    name: profileData.name || "",
    email: profileData.email || "",
    password: profileData.password || "",
    createdAt: new Date().toISOString(),
  };

  if (db) {
    try {
      await db.collection("users").doc(uid).set(profile, { merge: true });
      return profile;
    } catch (error) {
      console.warn("Unable to store user profile in Firestore:", error.message);
    }
  }

  const existing = fallbackStore.users.find((user) => user.uid === uid);
  if (existing) {
    Object.assign(existing, profile);
    return existing;
  }

  fallbackStore.users.push(profile);
  return profile;
};

const getUserProfile = async (uid) => {
  const db = getFirestoreDb();
  if (db) {
    try {
      const snapshot = await db.collection("users").doc(uid).get();
      if (!snapshot.exists) {
        return null;
      }
      return { uid: snapshot.id, ...snapshot.data() };
    } catch (error) {
      console.warn("Unable to read user profile from Firestore:", error.message);
    }
  }

  return fallbackStore.users.find((user) => user.uid === uid) || null;
};

const findUserByEmail = async (email) => {
  const db = getFirestoreDb();
  if (db) {
    try {
      const snapshot = await db.collection("users").where("email", "==", email).limit(1).get();
      if (snapshot.empty) {
        return null;
      }
      const doc = snapshot.docs[0];
      return { uid: doc.id, ...doc.data() };
    } catch (error) {
      console.warn("Unable to query users from Firestore:", error.message);
    }
  }

  return fallbackStore.users.find((user) => user.email === email) || null;
};

const createExpense = async (userId, expenseData) => {
  const db = getFirestoreDb();
  const payload = {
    userId,
    title: expenseData.title,
    amount: Number(expenseData.amount),
    category: expenseData.category,
    description: expenseData.description || "",
    date: expenseData.date ? new Date(expenseData.date) : new Date(),
  };

  if (db) {
    try {
      const docRef = await db.collection("expenses").add(payload);
      const snapshot = await docRef.get();
      return serializeExpense(snapshot);
    } catch (error) {
      console.warn("Unable to store expense in Firestore:", error.message);
    }
  }

  const expense = {
    _id: `expense-${expenseCounter++}`,
    user: userId,
    ...payload,
    date: payload.date.toISOString(),
  };
  fallbackStore.expenses.push(expense);
  return expense;
};

const getExpensesForUser = async (userId) => {
  const db = getFirestoreDb();
  if (db) {
    try {
      const snapshot = await db.collection("expenses").where("userId", "==", userId).get();
      return snapshot.docs.map(serializeExpense).sort((a, b) => new Date(b.date) - new Date(a.date));
    } catch (error) {
      console.warn("Unable to read expenses from Firestore:", error.message);
    }
  }

  return fallbackStore.expenses
    .filter((expense) => expense.user === userId)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
};

const getExpenseByIdForUser = async (expenseId, userId) => {
  const db = getFirestoreDb();
  if (db) {
    try {
      const snapshot = await db.collection("expenses").doc(expenseId).get();
      if (!snapshot.exists) {
        return null;
      }
      const data = snapshot.data();
      if (data.userId !== userId) {
        return null;
      }
      return serializeExpense(snapshot);
    } catch (error) {
      console.warn("Unable to read expense from Firestore:", error.message);
    }
  }

  return fallbackStore.expenses.find((expense) => expense._id === expenseId && expense.user === userId) || null;
};

const updateExpenseById = async (expenseId, userId, updateData) => {
  const db = getFirestoreDb();
  if (db) {
    try {
      const docRef = db.collection("expenses").doc(expenseId);
      const snapshot = await docRef.get();
      if (!snapshot.exists) {
        return null;
      }

      const currentData = snapshot.data();
      if (currentData.userId !== userId) {
        return null;
      }

      const payload = {
        ...currentData,
        ...updateData,
        amount: updateData.amount !== undefined ? Number(updateData.amount) : currentData.amount,
        date: updateData.date ? new Date(updateData.date) : currentData.date,
      };

      await docRef.update(payload);
      const updatedSnapshot = await docRef.get();
      return serializeExpense(updatedSnapshot);
    } catch (error) {
      console.warn("Unable to update expense in Firestore:", error.message);
    }
  }

  const expense = fallbackStore.expenses.find((item) => item._id === expenseId && item.user === userId);
  if (!expense) {
    return null;
  }

  Object.assign(expense, updateData);
  expense.amount = Number(expense.amount || 0);
  expense.date = new Date(expense.date || Date.now()).toISOString();
  return expense;
};

const deleteExpenseById = async (expenseId, userId) => {
  const db = getFirestoreDb();
  if (db) {
    try {
      const docRef = db.collection("expenses").doc(expenseId);
      const snapshot = await docRef.get();
      if (!snapshot.exists) {
        return false;
      }

      const currentData = snapshot.data();
      if (currentData.userId !== userId) {
        return false;
      }

      await docRef.delete();
      return true;
    } catch (error) {
      console.warn("Unable to delete expense from Firestore:", error.message);
    }
  }

  const index = fallbackStore.expenses.findIndex((expense) => expense._id === expenseId && expense.user === userId);
  if (index === -1) {
    return false;
  }

  fallbackStore.expenses.splice(index, 1);
  return true;
};

const getExpensesByCategoryForUser = async (userId, category) => {
  const db = getFirestoreDb();
  if (db) {
    try {
      const snapshot = await db.collection("expenses").where("userId", "==", userId).get();
      return snapshot.docs
        .map(serializeExpense)
        .filter((expense) => expense.category === category)
        .sort((a, b) => new Date(b.date) - new Date(a.date));
    } catch (error) {
      console.warn("Unable to fetch category expenses from Firestore:", error.message);
    }
  }

  return fallbackStore.expenses
    .filter((expense) => expense.user === userId && expense.category === category)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
};

const getMonthlySummaryForUser = async (userId, month, year) => {
  const db = getFirestoreDb();
  const allExpenses = db
    ? (await db.collection("expenses").where("userId", "==", userId).get()).docs.map(serializeExpense)
    : fallbackStore.expenses.filter((expense) => expense.user === userId);

  const startDate = new Date(Number(year), Number(month) - 1, 1);
  const endDate = new Date(Number(year), Number(month), 1);

  const filtered = allExpenses.filter((expense) => {
    const expenseDate = new Date(expense.date);
    return expenseDate >= startDate && expenseDate < endDate;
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
  createUserProfile,
  getUserProfile,
  findUserByEmail,
  createExpense,
  getExpensesForUser,
  getExpenseByIdForUser,
  updateExpenseById,
  deleteExpenseById,
  getExpensesByCategoryForUser,
  getMonthlySummaryForUser,
  isFirestoreAvailable,
  getFirestoreDb,
};
