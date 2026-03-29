import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.get(
  "/verify",
  requireAuth,
  requireRole("admin"),
  async (_req, res) => {
    const recipeCount = await prisma.recipe.count();
    return res.json({ ok: true, recipeCount });
  }
);

export default router;
