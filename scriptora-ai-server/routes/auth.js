import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import bcrypt from "bcryptjs";
import express from "express";
import rateLimit from "express-rate-limit";
import nodemailer from "nodemailer";
import { ObjectId } from "mongodb";
import { getDatabase } from "../db.js";
import { getSessionToken, requireAuth, sessionCookieOptions } from "../middleware/auth.js";

const router = express.Router();
const scrypt = promisify(scryptCallback);
const sessionDurationMs = 30 * 24 * 60 * 60 * 1000;
const resetDurationMs = 60 * 60 * 1000;
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many authentication requests. Try again later." },
});

router.use(
  ["/signup", "/login", "/forgot-password", "/reset-password"],
  authRateLimiter,
);

function publicUser(user) {
  return {
    $id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatar: user.avatar || null,
    bio: user.bio || "",
    role: user.role || "user",
    $createdAt: user.createdAt?.toISOString?.() || null,
  };
}

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

async function verifyPassword(password, storedHash) {
  if (typeof password !== "string" || password.length > 128 || typeof storedHash !== "string") {
    return false;
  }
  if (/^\$2[aby]\$/.test(storedHash)) {
    return bcrypt.compare(password, storedHash);
  }

  const [saltHex, hashHex] = storedHash.split(":");
  if (!saltHex || !hashHex) return false;
  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  if (salt.length !== 16 || expected.length !== 64) return false;
  const actual = await scrypt(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function hasResetEmailConfiguration() {
  return ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM"].every(
    (name) => Boolean(process.env[name]),
  );
}

async function startSession(user, res) {
  const token = randomBytes(32).toString("base64url");
  await getDatabase().collection("sessions").insertOne({
    userId: user._id.toString(),
    tokenHash: hashToken(token),
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + sessionDurationMs),
  });
  res.cookie("scriptora_session", token, sessionCookieOptions());
}

function sendResetEmail(email, url) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM) {
    const error = new Error("Password reset email is not configured. Set SMTP_* in the backend environment.");
    error.status = 503;
    throw error;
  }

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
  });

  return transporter.sendMail({
    from: SMTP_FROM,
    to: email,
    subject: "Reset your Scriptora password",
    text: `Use this link to reset your Scriptora password: ${url}\n\nThis link expires in one hour.`,
  });
}

router.post("/signup", async (req, res) => {
  const { name, email, password } = req.body || {};
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedName = String(name || "").trim();

  if (!normalizedName || normalizedName.length > 80 || normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || typeof password !== "string" || password.length < 8 || password.length > 128) {
    return res.status(400).json({ error: "Enter a name, valid email, and password with at least 8 characters." });
  }

  const user = {
    name: normalizedName,
    email: normalizedEmail,
    passwordHash: await hashPassword(password),
    avatar: null,
    role: "user",
    createdAt: new Date(),
  };

  try {
    const result = await getDatabase().collection("users").insertOne(user);
    user._id = result.insertedId;
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }
    throw error;
  }

  await startSession(user, res);
  return res.status(201).json({ user: publicUser(user) });
});

router.post("/login", async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = req.body?.password;
  const user = await getDatabase().collection("users").findOne({ email });

  if (!user || typeof password !== "string" || !(await verifyPassword(password, user.passwordHash))) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  if (!/^\$2[aby]\$/.test(user.passwordHash || "")) {
    await getDatabase().collection("users").updateOne(
      { _id: user._id, passwordHash: user.passwordHash },
      { $set: { passwordHash: await hashPassword(password) } },
    );
  }

  await startSession(user, res);
  return res.json({ user: publicUser(user) });
});

router.get(
  "/me",
  (req, res, next) => {
    if (!getSessionToken(req)) return res.json({ user: null });
    return requireAuth(req, res, next);
  },
  (req, res) => res.json({ user: publicUser(req.user) }),
);

router.post("/logout", async (req, res) => {
  const token = getSessionToken(req);
  if (token) {
    await getDatabase().collection("sessions").deleteOne({ tokenHash: hashToken(token) });
  }
  const clearOptions = sessionCookieOptions();
  delete clearOptions.maxAge;
  res.clearCookie("scriptora_session", clearOptions);
  return res.json({ success: true });
});

router.patch("/password", requireAuth, async (req, res) => {
  const { oldPassword, newPassword } = req.body || {};
  if (typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 128) {
    return res.status(400).json({ error: "New password must be between 8 and 128 characters." });
  }
  if (typeof oldPassword !== "string" || !(await verifyPassword(oldPassword, req.user.passwordHash))) {
    return res.status(400).json({ error: "Current password is incorrect." });
  }

  await getDatabase().collection("users").updateOne(
    { _id: req.user._id },
    { $set: { passwordHash: await hashPassword(newPassword) } },
  );
  await getDatabase().collection("sessions").deleteMany({
    userId: req.user._id.toString(),
    _id: { $ne: req.sessionId },
  });
  return res.json({ success: true });
});

router.post("/forgot-password", async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }

  if (!hasResetEmailConfiguration()) {
    return res.status(503).json({ error: "Password reset email is not configured." });
  }

  const user = await getDatabase().collection("users").findOne({ email });
  if (!user) {
    return res.json({ success: true });
  }

  const token = randomBytes(32).toString("base64url");
  await getDatabase().collection("passwordResets").insertOne({
    userId: user._id.toString(),
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + resetDurationMs),
  });

  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
  const resetUrl = new URL("/reset-password", frontendUrl);
  resetUrl.searchParams.set("token", token);
  try {
    await sendResetEmail(email, resetUrl.toString());
  } catch (error) {
    await getDatabase().collection("passwordResets").deleteOne({ tokenHash: hashToken(token) });
    throw error;
  }
  return res.json({ success: true });
});

router.post("/reset-password", async (req, res) => {
  const { token, password } = req.body || {};
  if (typeof token !== "string" || typeof password !== "string" || password.length < 8 || password.length > 128) {
    return res.status(400).json({ error: "A valid reset link and password between 8 and 128 characters are required." });
  }

  const resets = getDatabase().collection("passwordResets");
  const reset = await resets.findOne({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  });
  if (!reset) {
    return res.status(400).json({ error: "This password reset link is invalid or expired." });
  }

  const passwordHash = await hashPassword(password);
  const consumed = await resets.deleteOne({
    _id: reset._id,
    expiresAt: { $gt: new Date() },
  });
  if (!consumed.deletedCount) {
    return res.status(400).json({ error: "This password reset link is invalid or expired." });
  }

  await getDatabase().collection("users").updateOne(
    { _id: new ObjectId(reset.userId) },
    { $set: { passwordHash } },
  );
  await resets.deleteMany({ userId: reset.userId });
  await getDatabase().collection("sessions").deleteMany({ userId: reset.userId });
  return res.json({ success: true });
});

export default router;