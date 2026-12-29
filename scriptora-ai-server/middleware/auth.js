import { createHash } from "node:crypto";
import { ObjectId } from "mongodb";
import { getDatabase } from "../db.js";

export function getSessionToken(req) {
  const cookie = req.headers.cookie
    ?.split(";")
    .map((value) => value.trim())
    .find((value) => value.startsWith("scriptora_session="));

  if (cookie) {
    return decodeURIComponent(cookie.slice("scriptora_session=".length));
  }

  const authorization = req.headers.authorization || "";
  return authorization.startsWith("Bearer ") ? authorization.slice(7) : null;
}

export function sessionCookieOptions() {
  const secure = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/",
    maxAge: 30 * 24 * 60 * 60 * 1000,
  };
}

async function loadSession(req) {
  const token = getSessionToken(req);
  if (!token) return null;

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const database = getDatabase();
  const session = await database.collection("sessions").findOne({
    tokenHash,
    expiresAt: { $gt: new Date() },
  });
  if (!session || !ObjectId.isValid(session.userId)) return null;

  const user = await database.collection("users").findOne({
    _id: new ObjectId(session.userId),
  });
  return user ? { user, sessionId: session._id } : null;
}

export async function optionalAuth(req, _res, next) {
  try {
    const session = await loadSession(req);
    if (session) {
      req.user = session.user;
      req.sessionId = session.sessionId;
    }
    return next();
  } catch (error) {
    return next(error);
  }
}

export async function requireAuth(req, res, next) {
  try {
    const session = await loadSession(req);
    if (!session) {
      return res.status(401).json({ error: "Authentication required. Please sign in again." });
    }

    req.user = session.user;
    req.sessionId = session.sessionId;
    return next();
  } catch (error) {
    return next(error);
  }
}
