// middleware/auth.js
// Protect routes so only authenticated users can access them.

const admin = require("firebase-admin");
const jwt = require("jsonwebtoken");
const { createUserProfile, getUserProfile } = require("../utils/firestoreStore");

const verifyFirebaseToken = async (token) => {
  if (!token || !admin.apps || admin.apps.length === 0) {
    return null;
  }

  try {
    return await admin.auth().verifyIdToken(token);
  } catch (error) {
    return null;
  }
};

const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    token = req.headers.authorization.split(" ")[1];
  } else {
    return res.status(401).json({ message: "Not authorized, no token" });
  }

  try {
    const firebaseUser = await verifyFirebaseToken(token);
    if (firebaseUser?.uid) {
      let user = await getUserProfile(firebaseUser.uid);
      if (!user) {
        user = await createUserProfile(firebaseUser.uid, {
          name: firebaseUser.name || "",
          email: firebaseUser.email || "",
          password: "",
        });
      }

      req.user = user;
      return next();
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await getUserProfile(decoded.id);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Not authorized, token failed" });
  }
};

module.exports = protect;
