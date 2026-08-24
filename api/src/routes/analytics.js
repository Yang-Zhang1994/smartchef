import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler.js";

const router = Router();
const counts = new Map();

/** In-memory counters for demo; see docs/analytics-summary.json for published aggregate. */
router.post(
  "/event",
  asyncHandler(async (req, res) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!name) return res.status(400).json({ error: "name is required" });
    counts.set(name, (counts.get(name) || 0) + 1);
    return res.status(204).end();
  })
);

router.get(
  "/summary",
  asyncHandler(async (_req, res) => {
    const obj = Object.fromEntries(counts.entries());
    return res.json({ live: obj });
  })
);

export default router;
