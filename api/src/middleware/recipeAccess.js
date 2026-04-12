import { prisma } from "../lib/prisma.js";

export async function requireRecipeOwnerOrAdmin(req, res, next) {
  const id = Number.parseInt(String(req.params.id), 10);
  if (!Number.isFinite(id) || id < 1) {
    return res.status(400).json({ error: "Invalid recipe id" });
  }

  try {
    const [recipe, user] = await Promise.all([
      prisma.recipe.findUnique({
        where: { id },
        select: { id: true, authorId: true },
      }),
      prisma.user.findUnique({
        where: { id: req.userId },
        select: { id: true, role: true },
      }),
    ]);

    if (!recipe) {
      return res.status(404).json({ error: "Recipe not found" });
    }
    if (!user) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const isAdmin = user.role === "admin";
    const isOwner = recipe.authorId === req.userId;
    if (!isAdmin && !isOwner) {
      return res.status(403).json({ error: "Forbidden" });
    }

    req.recipeId = id;
    next();
  } catch (err) {
    next(err);
  }
}
