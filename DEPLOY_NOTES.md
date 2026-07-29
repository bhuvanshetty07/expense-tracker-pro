# What changed & how to deploy

## Migration (Firestore -> MongoDB/Mongoose)
- middleware/auth.js, controllers/authController.js, controllers/expenseController.js
  were rewritten to use your Mongoose User/Expense models instead of firestoreStore.
- server.js: removed the /config.js Firebase route.
- package.json: removed firebase-admin, added mongoose.

## New features
- models/ActivityLog.js + logging on create/update/delete (routes/expenses.js -> GET /expenses/logs)
- Savings suggestions endpoint: GET /expenses/suggestions/savings
- Dashboard (public/app.js): monthly trend chart, "Recent activity" panel, "Savings suggestions" panel
- Bonus fix: search box now re-focuses itself after each debounced render (the losing-focus bug)

## Files I had to reconstruct (I never saw your originals)
These are standard, common implementations, but check them against your real files
before deleting your originals — if your versions differ (e.g. different JWT expiry
in generateToken.js, different error shape in errorHandler.js), keep yours instead:
- utils/asyncHandler.js
- utils/generateToken.js
- middleware/errorHandler.js
- controllers/healthController.js

## To deploy
1. Copy every file in this folder into your project, overwriting the matching paths.
2. Delete utils/firestoreStore.js (nothing references it anymore).
3. Run: npm uninstall firebase-admin && npm install
4. Make sure Render's env vars include MONGO_URI and JWT_SECRET (Firebase vars can be removed).
5. git add -A && git commit -m "Migrate to Mongoose, add logs/suggestions/trend chart" && git push
6. Confirm Render auto-deploys, or trigger a manual deploy from the Render dashboard.
