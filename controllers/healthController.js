// controllers/healthController.js
// This controller returns the backend health message for the home route.

const getHealthMessage = (req, res) => {
  res.status(200).send("Expense Tracker Pro Backend Running");
};

module.exports = {
  getHealthMessage,
};
