import express from "express";
import rateLimit from "express-rate-limit";

import { chat } from "../controllers/aiController.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();
router.use(
  rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many AI requests. Please try again later." },
  }),
);

router.post("/chat", requireAuth, chat);

export default router;
