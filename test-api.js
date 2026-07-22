// test-api.js
// This script exercises the backend routes end to end.
// It registers a user, logs in, creates expenses, fetches summaries, and verifies the responses.

const http = require("http");
const { startServer } = require("./server");

const baseUrl = "http://127.0.0.1:5000";

const request = (path, options = {}) => {
  return new Promise((resolve, reject) => {
    const req = http.request(
      `${baseUrl}${path}`,
      {
        method: options.method || "GET",
        headers: options.headers || {},
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          resolve({ statusCode: res.statusCode, body: data });
        });
      }
    );

    req.on("error", reject);

    if (options.body) {
      req.write(JSON.stringify(options.body));
    }

    req.end();
  });
};

const getJsonBody = (response) => {
  try {
    return JSON.parse(response.body);
  } catch (error) {
    throw new Error(`Expected JSON response but received: ${response.body}`);
  }
};

const runTests = async () => {
  await startServer();

  const uniqueEmail = `test-${Date.now()}@example.com`;

  const registerResponse = await request("/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: {
      name: "Test User",
      email: uniqueEmail,
      password: "password123",
    },
  });

  const registerData = getJsonBody(registerResponse);
  if (registerResponse.statusCode !== 201) {
    throw new Error(`Register failed: ${registerResponse.body}`);
  }

  const token = registerData.token;

  const meResponse = await request("/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (meResponse.statusCode !== 200) {
    throw new Error(`Auth profile lookup failed: ${meResponse.body}`);
  }

  const createExpenseResponse = await request("/expenses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: {
      title: "Groceries",
      amount: 45.5,
      category: "Food",
      description: "Weekly food shopping",
      date: "2026-07-15T00:00:00.000Z",
    },
  });

  if (createExpenseResponse.statusCode !== 201) {
    throw new Error(`Create expense failed: ${createExpenseResponse.body}`);
  }

  const getExpensesResponse = await request("/expenses", {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (getExpensesResponse.statusCode !== 200) {
    throw new Error(`Get expenses failed: ${getExpensesResponse.body}`);
  }

  const summaryResponse = await request("/expenses/summary/monthly?month=7&year=2026", {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (summaryResponse.statusCode !== 200) {
    throw new Error(`Summary failed: ${summaryResponse.body}`);
  }

  console.log("API smoke test passed");
  console.log("Register response:", registerData.email);
  console.log("Summary response:", summaryResponse.body);
};

runTests().catch((error) => {
  console.error("API smoke test failed:", error.message);
  process.exit(1);
});
