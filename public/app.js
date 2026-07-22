const state = {
  user: null,
  expenses: [],
  filters: { category: "All", search: "", month: new Date().getMonth() + 1, year: new Date().getFullYear() },
  editingExpense: null,
  mode: "register",
  message: "",
};

const API = window.location.origin || "http://127.0.0.1:5000";
const authPanel = document.getElementById("auth-panel");
const appShell = document.getElementById("app-shell");
let firebaseAuth = null;
let firebaseApp = null;

function getFirebaseConfig() {
  const config = window.__FIREBASE_CONFIG__ || {};
  if (!config.apiKey || !config.projectId) {
    return null;
  }
  return config;
}

async function requestJson(url, options = {}) {
  try {
    const response = await fetch(url, options);
    let data = null;

    try {
      data = await response.json();
    } catch (error) {
      data = { message: "Request failed" };
    }

    return { response, data };
  } catch (error) {
    return { response: null, data: { message: error.message || "Network error" } };
  }
}

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showToast(message) {
  state.message = message;
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2500);
}

function renderAuth() {
  if (!state.user) {
    authPanel.innerHTML = `
      <div class="card" style="margin-top: 12px;">
        <h3>${state.mode === "register" ? "Create your account" : "Welcome back"}</h3>
        <form id="auth-form">
          ${state.mode === "register" ? '<input name="name" placeholder="Name" />' : ""}
          <input name="email" placeholder="Email" required />
          <input name="password" type="password" placeholder="Password" required />
          <div class="grid">
            <button type="submit">${state.mode === "register" ? "Register" : "Login"}</button>
            <button type="button" class="secondary" id="toggle-mode">${state.mode === "register" ? "Switch to Login" : "Switch to Register"}</button>
          </div>
        </form>
      </div>
    `;
    document.getElementById("auth-form").addEventListener("submit", handleAuthSubmit);
    document.getElementById("toggle-mode").addEventListener("click", () => {
      state.mode = state.mode === "register" ? "login" : "register";
      renderAuth();
    });
    return;
  }

  authPanel.innerHTML = `
    <div class="card" style="margin-top: 12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap: 10px;">
      <div><strong>${escapeHtml(state.user.name)}</strong><div class="muted">${escapeHtml(state.user.email)}</div></div>
      <button id="logout-btn" class="secondary">Logout</button>
    </div>
  `;
  document.getElementById("logout-btn").addEventListener("click", logout);
}

function renderDashboard() {
  if (!state.user) {
    appShell.innerHTML = `
      <div class="card">
        <h3>Please sign in to access your dashboard.</h3>
      </div>
    `;
    return;
  }

  const visibleExpenses = getFilteredExpenses();
  const total = visibleExpenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
  const categories = visibleExpenses.reduce((acc, expense) => {
    acc[expense.category] = (acc[expense.category] || 0) + Number(expense.amount || 0);
    return acc;
  }, {});
  const totalCategories = Object.entries(categories).sort((a, b) => b[1] - a[1]);
  const maxCategoryValue = totalCategories[0] ? totalCategories[0][1] : 1;
  const summaryStats = getSummaryStats(visibleExpenses);
  const pieChartMarkup = buildPieChartMarkup(totalCategories);
  const barChartMarkup = buildBarChartMarkup(totalCategories);

  appShell.innerHTML = `
    <div class="summary-grid">
      <div class="summary-card">
        <div class="pill">Total in view</div>
        <h2>₹${total.toFixed(2)}</h2>
        <div class="muted">${visibleExpenses.length} matching expenses</div>
      </div>
      <div class="summary-card">
        <div class="pill">Expenses count</div>
        <h2>${summaryStats.count}</h2>
        <div class="muted">Tracked entries in this view</div>
      </div>
      <div class="summary-card">
        <div class="pill">Largest category</div>
        <h2>${summaryStats.largestCategory || "—"}</h2>
        <div class="muted">${summaryStats.largestValue ? `₹${summaryStats.largestValue.toFixed(2)}` : "No data"}</div>
      </div>
      <div class="summary-card">
        <div class="pill">Month</div>
        <h2>${state.filters.month}/${state.filters.year}</h2>
        <div class="muted">Current report window</div>
      </div>
    </div>
    <div class="card" style="margin-bottom: 16px;">
      <h3>${state.editingExpense ? "Edit expense" : "Add expense"}</h3>
      <form id="expense-form">
        <div class="grid">
          <input name="title" placeholder="Title" required value="${escapeHtml(state.editingExpense?.title || "")}" />
          <input name="amount" type="number" step="0.01" placeholder="Amount" required value="${escapeHtml(state.editingExpense?.amount || "")}" />
          <select name="category">
            ${["Food", "Travel", "Utilities", "Shopping", "Health", "Other"].map((value) => `<option value="${value}" ${state.editingExpense?.category === value ? "selected" : ""}>${value}</option>`).join("")}
          </select>
          <input name="date" type="date" required value="${escapeHtml(state.editingExpense ? new Date(state.editingExpense.date).toISOString().slice(0, 10) : "")}" />
        </div>
        <input name="description" placeholder="Description" value="${escapeHtml(state.editingExpense?.description || "")}" />
        <div class="grid">
          <button type="submit">${state.editingExpense ? "Update" : "Save"} expense</button>
          <button type="button" class="secondary" id="cancel-edit">${state.editingExpense ? "Cancel" : "Clear"}</button>
        </div>
      </form>
    </div>
    <div class="card" style="margin-bottom: 16px;">
      <h3>Filters</h3>
      <div class="grid">
        <input id="search-input" placeholder="Search title or note" value="${escapeHtml(state.filters.search)}" />
        <select id="category-filter">
          <option value="All" ${state.filters.category === "All" ? "selected" : ""}>All</option>
          ${["Food", "Travel", "Utilities", "Shopping", "Health", "Other"].map((value) => `<option value="${value}" ${state.filters.category === value ? "selected" : ""}>${value}</option>`).join("")}
        </select>
        <input id="month-filter" type="number" min="1" max="12" value="${state.filters.month}" />
        <input id="year-filter" type="number" value="${state.filters.year}" />
      </div>
    </div>
    <div class="card">
      <h3>Insights</h3>
      <div class="chart-grid">
        <div class="chart-card">
          <h4>Category breakdown</h4>
          ${pieChartMarkup}
        </div>
        <div class="chart-card">
          <h4>Spending by category</h4>
          ${barChartMarkup}
        </div>
      </div>
      <div class="list">${visibleExpenses.length ? visibleExpenses.map(renderExpense).join("") : '<div class="empty-state">No expenses yet for this view.</div>'}</div>
    </div>
  `;

  const form = appShell.querySelector("#expense-form");
  if (form) form.addEventListener("submit", handleExpenseSubmit);
  const clearBtn = appShell.querySelector("#cancel-edit");
  if (clearBtn) clearBtn.addEventListener("click", () => { state.editingExpense = null; renderDashboard(); });
  const searchInput = appShell.querySelector("#search-input");

searchInput?.addEventListener("input", (event) => {
  state.filters.search = event.target.value;

  clearTimeout(window.searchTimer);

  window.searchTimer = setTimeout(() => {
    renderDashboard();
  }, 300);
}); 
  appShell.querySelector("#category-filter")?.addEventListener("change", (event) => { state.filters.category = event.target.value; renderDashboard(); });
  appShell.querySelector("#month-filter")?.addEventListener("change", (event) => { state.filters.month = Number(event.target.value); renderDashboard(); });
  appShell.querySelector("#year-filter")?.addEventListener("change", (event) => { state.filters.year = Number(event.target.value); renderDashboard(); });
  appShell.querySelectorAll("[data-edit]").forEach((btn) => btn.addEventListener("click", () => startEdit(btn.dataset.edit)));
  appShell.querySelectorAll("[data-delete]").forEach((btn) => btn.addEventListener("click", () => deleteExpense(btn.dataset.delete)));
}

function getSummaryStats(expenses) {
  const count = expenses.length;
  const totals = expenses.reduce((acc, expense) => {
    acc[expense.category] = (acc[expense.category] || 0) + Number(expense.amount || 0);
    return acc;
  }, {});

  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const [largestCategory, largestValue] = entries[0] || [];

  return {
    count,
    largestCategory: largestCategory || "—",
    largestValue: largestValue ? Number(largestValue) : 0,
  };
}

function buildPieChartMarkup(categories) {
  if (!categories.length) {
    return '<div class="empty-state">No category data available yet.</div>';
  }

  const colors = ["#38bdf8", "#22c55e", "#f59e0b", "#a78bfa", "#fb7185", "#f97316"];
  const total = categories.reduce((sum, [, value]) => sum + Number(value || 0), 0);
  let start = 0;
  const segments = categories.map(([name, value], index) => {
    const portion = total ? (Number(value || 0) / total) * 360 : 0;
    const end = start + portion;
    const color = colors[index % colors.length];
    const segment = `${color} ${start}deg ${end}deg`;
    start = end;
    return { name, value, segment };
  });

  const background = `conic-gradient(${segments.map((segment) => segment.segment).join(",")})`;

  return `
    <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap; justify-content:center;">
      <div class="pie-chart" style="background:${background};"></div>
      <div style="min-width: 140px;">
        ${segments.map((segment) => `<div style="display:flex; justify-content:space-between; margin-top:8px;"><span>${escapeHtml(segment.name)}</span><strong>₹${Number(segment.value).toFixed(2)}</strong></div>`).join("")}
      </div>
    </div>
  `;
}

function buildBarChartMarkup(categories) {
  if (!categories.length) {
    return '<div class="empty-state">No category data available yet.</div>';
  }

  const maxCategoryValue = categories[0] ? categories[0][1] : 1;
  return `
    <div style="display:grid; gap:10px;">
      ${categories.map(([name, value]) => `
        <div class="chart-row">
          <span>${escapeHtml(name)}</span>
          <div class="bar" style="width:${(Number(value || 0) / maxCategoryValue) * 100}%"></div>
          <span>₹${Number(value).toFixed(2)}</span>
        </div>
      `).join("")}
    </div>
  `;
}

function renderExpense(expense) {
  return `
    <div class="expense-item">
      <div>
        <strong>${escapeHtml(expense.title)}</strong>
        <div class="muted">${escapeHtml(expense.category)} • ${new Date(expense.date).toLocaleDateString()}</div>
        <div class="muted">${escapeHtml(expense.description || "No description")}</div>
      </div>
      <div style="text-align:right;">
        <div><strong>₹${Number(expense.amount).toFixed(2)}</strong></div>
        <div class="muted">${escapeHtml(expense._id ? expense._id.slice(0, 8) : "")}</div>
        <div class="actions" style="margin-top:6px;">
          <button type="button" class="secondary" data-edit="${expense._id}">Edit</button>
          <button type="button" class="secondary" data-delete="${expense._id}">Delete</button>
        </div>
      </div>
    </div>
  `;
}

function getFilteredExpenses() {
  return state.expenses.filter((expense) => {
    const expenseDate = new Date(expense.date);
    const inMonth = expenseDate.getMonth() + 1 === state.filters.month && expenseDate.getFullYear() === state.filters.year;
    const matchesSearch = !state.filters.search || `${expense.title} ${expense.description}`.toLowerCase().includes(state.filters.search.toLowerCase());
    const matchesCategory = state.filters.category === "All" || expense.category === state.filters.category;
    return inMonth && matchesSearch && matchesCategory;
  });
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  const form = event.target;
  const payload = Object.fromEntries(new FormData(form).entries());
  const endpoint = state.mode === "register" ? "/auth/register" : "/auth/login";

  if (window.firebase && getFirebaseConfig()) {
    try {
      if (!firebaseAuth || !firebaseApp) {
        firebaseApp = window.firebase.apps.length ? window.firebase.apps[0] : window.firebase.initializeApp(getFirebaseConfig());
        firebaseAuth = window.firebase.auth();
      }

      const email = payload.email;
      const password = payload.password;
      const authMethod = state.mode === "register"
        ? firebaseAuth.createUserWithEmailAndPassword(email, password)
        : firebaseAuth.signInWithEmailAndPassword(email, password);
      const result = await authMethod;
      const idToken = await result.user.getIdToken();
      const { response, data } = await requestJson(`${API}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, idToken }),
      });

      if (!response?.ok) {
        showToast(data.message || "Authentication failed");
        return;
      }

      localStorage.setItem("token", data.token);
      state.user = { name: data.name, email: data.email };
      showToast("Signed in successfully");
      await loadExpenses();
      renderAuth();
      renderDashboard();
    } catch (error) {
      showToast(error.message || "Authentication failed");
    }
    return;
  }

  const { response, data } = await requestJson(`${API}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response?.ok) {
    showToast(data.message || "Authentication failed");
    return;
  }

  localStorage.setItem("token", data.token);
  state.user = { name: data.name, email: data.email };
  showToast("Signed in successfully");
  await loadExpenses();
  renderAuth();
  renderDashboard();
}

async function loadExpenses() {
  const token = localStorage.getItem("token");
  if (!token) return;
  const { response, data } = await requestJson(`${API}/expenses`, { headers: { Authorization: `Bearer ${token}` } });
  if (response?.ok && Array.isArray(data)) {
    state.expenses = data;
  } else {
    showToast(data.message || "Unable to load expenses");
  }
}

async function logout() {
  try {
    if (firebaseAuth) {
      await firebaseAuth.signOut();
    }
  } catch (error) {
    console.warn("Firebase signout skipped", error.message);
  }

  localStorage.removeItem("token");
  state.user = null;
  state.expenses = [];
  state.editingExpense = null;
  renderAuth();
  renderDashboard();
  showToast("You have been signed out");
}

async function handleExpenseSubmit(event) {
  event.preventDefault();
  const token = localStorage.getItem("token");
  if (!token) return;
  const form = event.target;
  const payload = Object.fromEntries(new FormData(form).entries());
  const isEditing = Boolean(state.editingExpense);
  payload.amount = Number(payload.amount);
  payload.date = new Date(payload.date).toISOString();

  const url = state.editingExpense ? `${API}/expenses/${state.editingExpense._id}` : `${API}/expenses`;
  const method = state.editingExpense ? "PUT" : "POST";
  const { response, data } = await requestJson(url, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) });
  if (response?.ok) {
    form.reset();
    state.editingExpense = null;
    await loadExpenses();
    renderDashboard();
    showToast(isEditing ? "Expense updated" : "Expense saved");
  } else {
    showToast(data.message || "Unable to save expense");
  }
}

function startEdit(id) {
  const expense = state.expenses.find((item) => item._id === id);
  if (!expense) return;
  state.editingExpense = expense;
  renderDashboard();
}

async function deleteExpense(id) {
  const token = localStorage.getItem("token");
  if (!token) return;
  const { response, data } = await requestJson(`${API}/expenses/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
  if (response?.ok) {
    await loadExpenses();
    state.editingExpense = null;
    renderDashboard();
    showToast("Expense removed");
  } else {
    showToast(data.message || "Unable to delete expense");
  }
}

async function bootstrap() {
  const config = getFirebaseConfig();
  if (window.firebase && config) {
    try {
      firebaseApp = window.firebase.apps.length ? window.firebase.apps[0] : window.firebase.initializeApp(config);
      firebaseAuth = window.firebase.auth();
      firebaseAuth.onAuthStateChanged(async (user) => {
        if (!user) {
          renderAuth();
          renderDashboard();
          return;
        }

        const token = await user.getIdToken();
        localStorage.setItem("token", token);
        try {
          const { response, data } = await requestJson(`${API}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
          if (response?.ok) {
            state.user = data;
            await loadExpenses();
          }
        } catch (error) {
          console.error(error);
        }
        renderAuth();
        renderDashboard();
      });
      return;
    } catch (error) {
      console.warn("Firebase client initialization skipped", error.message);
    }
  }

  const token = localStorage.getItem("token");
  if (token) {
    try {
      const { response, data } = await requestJson(`${API}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
      if (response?.ok) {
        state.user = data;
        await loadExpenses();
      }
    } catch (error) {
      console.error(error);
    }
  }
  renderAuth();
  renderDashboard();
}

bootstrap();
