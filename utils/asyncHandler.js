// utils/asyncHandler.js
// This helper prevents repeated try/catch blocks in controllers.

const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
