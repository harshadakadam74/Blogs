import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, ".env") });

const app = express();
const { connectDatabase } = await import("./db.js");
const { default: aiRouter } = await import("./routes/ai.js");
const { default: authRouter } = await import("./routes/auth.js");
const { default: dataRouter } = await import("./routes/data.js");
const { default: filesRouter } = await import("./routes/files.js");

const allowedOrigin = new URL(
  process.env.FRONTEND_URL || "http://localhost:5173",
).origin;
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: allowedOrigin, credentials: true }));
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const isMutation = !["GET", "HEAD", "OPTIONS"].includes(req.method);
  if (isMutation && origin && origin !== allowedOrigin) {
    return res.status(403).json({ error: "Request origin is not allowed." });
  }
  return next();
});
app.use(express.json({ limit: "1mb" }));
app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRouter);
app.use("/api", dataRouter);
app.use("/api/files", filesRouter);
app.use("/api/ai", aiRouter);

const PORT = Number(process.env.PORT) || 8787;

app.use((error, _req, res, _next) => {
  console.error("API error:", error);
  const status = error.code === "LIMIT_FILE_SIZE" || error.type === "entity.too.large"
    ? 413
    : error.status || (error.code === 11000 ? 409 : 500);
  const message = error.code === 11000
    ? "A record with these details already exists."
    : status >= 500 && process.env.NODE_ENV !== "production"
      ? error.message
      : status >= 500
      ? "The request could not be completed."
      : error.message;
  res.status(status).json({ error: message });
});
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found. Check the backend version and API path." });
});

await connectDatabase();
app.listen(PORT, () => {
  console.log(`Server Running on ${PORT}`);
  console.log(`Allowed frontend origin: ${allowedOrigin}`);
  console.log(`MongoDB connected; Gemini key configured: ${Boolean(process.env.GEMINI_API_KEY)}`);
});