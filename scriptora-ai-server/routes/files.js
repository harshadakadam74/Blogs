import express from "express";
import multer from "multer";
import { ObjectId } from "mongodb";
import { getDatabase, getFilesBucket } from "../db.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.mimetype)) {
      const error = new Error("Only JPEG, PNG, WebP, or GIF images are supported.");
      error.status = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});

function fileView(file) {
  return {
    $id: file._id.toString(),
    filename: file.filename,
    contentType: file.contentType,
    size: file.length,
    $createdAt: file.uploadDate?.toISOString?.() || null,
  };
}

router.post("/", requireAuth, upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Choose an image to upload." });

  const kind = req.body?.kind === "avatar" ? "avatar" : "post";
  const bucket = getFilesBucket();
  const stream = bucket.openUploadStream(req.file.originalname, {
    contentType: req.file.mimetype,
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
