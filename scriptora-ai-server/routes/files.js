import express from "express";
import multer from "multer";
import path from "node:path";
import rateLimit from "express-rate-limit";
import { ObjectId } from "mongodb";
import { getDatabase, getFilesBucket } from "../db.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();
const supportedImageTypes = new Map([
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".webp", "image/webp"],
  [".gif", "image/gif"],
]);
const uploadRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many image uploads. Please try again later." },
});
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (supportedImageTypes.get(extension) !== file.mimetype) {
      const error = new Error("Choose a JPEG, PNG, WebP, or GIF image with a matching file extension.");
      error.status = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});

function detectImageType(buffer) {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "image/jpeg";
  }
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return "image/png";
  }
  if (buffer.subarray(0, 6).toString("ascii").match(/^GIF8[79]a$/)) {
    return "image/gif";
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

function fileView(file) {
  return {
    $id: file._id.toString(),
    filename: file.filename,
    contentType: file.contentType,
    size: file.length,
    $createdAt: file.uploadDate?.toISOString?.() || null,
  };
}

router.post("/", requireAuth, uploadRateLimiter, upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Choose an image to upload." });
  const detectedType = detectImageType(req.file.buffer);
  if (!detectedType || detectedType !== req.file.mimetype) {
    return res.status(400).json({ error: "The uploaded file does not match its declared image type." });
  }

  const kind = req.body?.kind === "avatar" ? "avatar" : "post";
  const bucket = getFilesBucket();
  const filename = path.basename(req.file.originalname).replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 120);
  const stream = bucket.openUploadStream(filename || `image${path.extname(req.file.originalname).toLowerCase()}`, {
    contentType: detectedType,
    metadata: {
      ownerId: req.user._id.toString(),
      kind,
    },
  });
  await new Promise((resolve, reject) => {
    stream.once("finish", resolve);
    stream.once("error", reject);
    stream.end(req.file.buffer);
  });

  const [file] = await bucket.find({ _id: stream.id }).toArray();
  return res.status(201).json(fileView(file));
});

router.get("/:id", async (req, res, next) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ error: "Image not found." });
  const bucket = getFilesBucket();
  const [file] = await bucket.find({ _id: new ObjectId(req.params.id) }).toArray();
  if (!file) return res.status(404).json({ error: "Image not found." });

  res.setHeader("Content-Type", file.contentType || "application/octet-stream");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  const stream = bucket.openDownloadStream(file._id);
  stream.on("error", next);
  return stream.pipe(res);
});

router.delete("/:id", requireAuth, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ error: "Image not found." });
  const bucket = getFilesBucket();
  const [file] = await bucket.find({ _id: new ObjectId(req.params.id) }).toArray();
  if (!file || file.metadata?.ownerId !== req.user._id.toString()) {
    return res.status(404).json({ error: "Image not found." });
  }
  await bucket.delete(file._id);
  await getDatabase().collection("users").updateMany(
    { avatar: file._id.toString() },
    { $set: { avatar: null } },
  );
  return res.json({ success: true });
});

export default router;
