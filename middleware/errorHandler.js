// middleware/errorHandler.js
// This middleware catches errors thrown in the app and sends a clean response.

const errorHandler = (err, req, res, next) => {
  console.error(err.stack);

  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Server Error",
  });
};

module.exports = errorHandler;
