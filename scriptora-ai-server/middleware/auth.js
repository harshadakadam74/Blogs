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

export async function requireAuth(req, res, next) {
  try {
    const token = getSessionToken(req);
    if (!token) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");
    const database = getDatabase();
    const session = await database.collection("sessions").findOne({
      tokenHash,
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      return res.status(401).json({ error: "Session expired. Please sign in again." });
    }

    const user = await database.collection("users").findOne({
      _id: new ObjectId(session.userId),
    });

    if (!user) {
      return res.status(401).json({ error: "Account not found" });
    }

    req.user = user;
    req.sessionId = session._id;
    return next();
  } catch (error) {
    return next(error);
  }
}
