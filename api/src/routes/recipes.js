import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { validateRecipeCreate } from "../validation/recipe.js";

const router = Router();

router.get("/", async (req, res) => {
  const limitRaw = req.query.limit;
  const offsetRaw = req.query.offset;
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(String(limitRaw ?? "20"), 10) || 20)
  );
  const offset = Math.max(0, Number.parseInt(String(offsetRaw ?? "0"), 10) || 0);

  const [recipes, total] = await Promise.all([
    prisma.recipe.findMany({
      take: limit,
      skip: offset,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        instructions: true,
        createdAt: true,
        author: { select: { id: true, username: true } },
      },
    }),
    prisma.recipe.count(),
  ]);

  return res.json({
    items: recipes,
    total,
    limit,
    offset,
  });
});

router.post("/", requireAuth, async (req, res) => {
  const { valid, errors, title, instructions } = validateRecipeCreate(req.body ?? {});
  if (!valid) {
    return res.status(400).json({ error: "Validation failed", details: errors });
  }

  const recipe = await prisma.recipe.create({
    data: {
      title,
      instructions,
      authorId: req.userId,
    },
    select: {
      id: true,
      title: true,
      instructions: true,
      createdAt: true,
      authorId: true,
    },
  });

  return res.status(201).json({ recipe });
});

export default router;
