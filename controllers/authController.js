// controllers/authController.js
// Handles user registration and login using JWT plus Firebase-backed user profiles.

const admin = require("firebase-admin");
const bcrypt = require("bcryptjs");
const generateToken = require("../utils/generateToken");
const asyncHandler = require("../utils/asyncHandler");
const { createUserProfile, findUserByEmail, getUserProfile } = require("../utils/firestoreStore");

const createFirebaseUser = async (name, email, password) => {
  if (!admin.apps || admin.apps.length === 0) {
    return null;
  }

  try {
    return await admin.auth().createUser({ email, password, displayName: name });
  } catch (error) {
    console.warn("Firebase Auth registration unavailable:", error.message);
    return null;
  }
};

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

const registerUser = asyncHandler(async (req, res) => {
  const { name, email, password, idToken } = req.body;

  if (!name || !email || (!password && !idToken)) {
    return res.status(400).json({ message: "Please provide name, email, and password" });
  }

  const existingUser = await findUserByEmail(email);
  if (existingUser) {
    return res.status(400).json({ message: "User already exists" });
  }

  if (idToken) {
    const decodedToken = await verifyFirebaseToken(idToken);
    if (!decodedToken?.uid) {
      return res.status(401).json({ message: "Invalid Firebase session" });
    }

    const user = await createUserProfile(decodedToken.uid, {
      name: name || decodedToken.name || "",
      email: email || decodedToken.email || "",
      password: "",
    });

    return res.status(201).json({
      _id: user.uid,
      name: user.name,
      email: user.email,
      token: generateToken(user.uid),
    });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const firebaseUser = await createFirebaseUser(name, email, password);
  const uid = firebaseUser?.uid || `user-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const user = await createUserProfile(uid, {
    name,
    email,
    password: hashedPassword,
  });

  res.status(201).json({
    _id: user.uid,
    name: user.name,
    email: user.email,
    token: generateToken(user.uid),
  });
});

const loginUser = asyncHandler(async (req, res) => {
  const { email, password, idToken } = req.body;

  if (!email || (!password && !idToken)) {
    return res.status(400).json({ message: "Please provide email and password" });
  }

  if (idToken) {
    const decodedToken = await verifyFirebaseToken(idToken);
    if (!decodedToken?.uid) {
      return res.status(401).json({ message: "Invalid Firebase session" });
    }

    const existingUser = await getUserProfile(decodedToken.uid);
    if (!existingUser) {
      const profile = await createUserProfile(decodedToken.uid, {
        name: decodedToken.name || "",
        email: decodedToken.email || email,
        password: "",
      });
      return res.json({
        _id: profile.uid,
        name: profile.name,
        email: profile.email,
        token: generateToken(profile.uid),
      });
    }

    return res.json({
      _id: existingUser.uid,
      name: existingUser.name,
      email: existingUser.email,
      token: generateToken(existingUser.uid),
    });
  }

  const user = await findUserByEmail(email);
  if (!user || !user.password) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  res.json({
    _id: user.uid,
    name: user.name,
    email: user.email,
    token: generateToken(user.uid),
  });
});

const getCurrentUser = asyncHandler(async (req, res) => {
  const profile = await getUserProfile(req.user.uid || req.user._id);

  if (!profile) {
    return res.status(404).json({ message: "User not found" });
  }

  res.json({
    _id: profile.uid,
    name: profile.name,
    email: profile.email,
  });
});

module.exports = {
  registerUser,
  loginUser,
  getCurrentUser,
};
