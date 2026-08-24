import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { requireAuth } from "../middleware/auth.js";
import { requireRecipeOwnerOrAdmin } from "../middleware/recipeAccess.js";
import { parsePositiveIntList } from "../lib/queryIds.js";
import { findSimilarRecipes } from "../lib/recommendations.js";
import {
  validateRecipeCreate,
  validateRecipeIngredientLines,
  validateRecipeUpdate,
} from "../validation/recipe.js";

const router = Router();

const recipeListSelect = {
  id: true,
  title: true,
  instructions: true,
  createdAt: true,
  author: { select: { id: true, username: true } },
};

async function assertIngredientIdsExist(ingredientIds) {
  if (ingredientIds.length === 0) return true;
  const count = await prisma.ingredient.count({
    where: { id: { in: ingredientIds } },
  });
  return count === ingredientIds.length;
}

router.get("/", asyncHandler(async (req, res) => {
  const limitRaw = req.query.limit;
  const offsetRaw = req.query.offset;
  const qRaw = req.query.q;
  const authorRaw = req.query.authorId;

  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(String(limitRaw ?? "20"), 10) || 20)
  );
  const offset = Math.max(0, Number.parseInt(String(offsetRaw ?? "0"), 10) || 0);
  const q = typeof qRaw === "string" ? qRaw.trim() : "";
  const authorIdParsed = Number.parseInt(String(authorRaw ?? ""), 10);
  const authorFilter =
    authorRaw !== undefined && authorRaw !== "" && Number.isFinite(authorIdParsed) && authorIdParsed > 0
      ? authorIdParsed
      : null;

  const textSearch = q
    ? {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { instructions: { contains: q, mode: "insensitive" } },
        ],
      }
    : {};

  const where = {
    AND: [textSearch, authorFilter ? { authorId: authorFilter } : {}],
  };

  const [recipes, total] = await Promise.all([
    prisma.recipe.findMany({
      where,
      take: limit,
      skip: offset,
      orderBy: { createdAt: "desc" },
      select: recipeListSelect,
    }),
    prisma.recipe.count({ where }),
  ]);

  return res.json({
    items: recipes,
    total,
    limit,
    offset,
  });
}));

router.get("/match", asyncHandler(async (req, res) => {
  const ids = parsePositiveIntList(req.query.ingredientIds);
  const limitRaw = req.query.limit;
  const offsetRaw = req.query.offset;
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(String(limitRaw ?? "20"), 10) || 20)
  );
  const offset = Math.max(0, Number.parseInt(String(offsetRaw ?? "0"), 10) || 0);

  if (ids.length === 0) {
    return res.status(400).json({
      error: "ingredientIds is required",
      details: [{ field: "ingredientIds", message: "Provide at least one ingredient id" }],
    });
  }

  const where = {
    AND: ids.map((ingredientId) => ({
      ingredients: { some: { ingredientId } },
    })),
  };

  const [recipes, total] = await Promise.all([
    prisma.recipe.findMany({
      where,
      take: limit,
      skip: offset,
      orderBy: { createdAt: "desc" },
      select: recipeListSelect,
    }),
    prisma.recipe.count({ where }),
  ]);

  return res.json({
    items: recipes,
    total,
    limit,
    offset,
    ingredientIds: ids,
  });
}));

router.get("/:id/similar", asyncHandler(async (req, res) => {
  const id = Number.parseInt(String(req.params.id), 10);
  if (!Number.isFinite(id) || id < 1) {
    return res.status(400).json({ error: "Invalid recipe id" });
  }
  const limit = Math.min(
    10,
    Math.max(1, Number.parseInt(String(req.query.limit ?? "5"), 10) || 5)
  );
  const result = await findSimilarRecipes(prisma, id, limit);
  if (result.recipes.length === 0) {
    const exists = await prisma.recipe.count({ where: { id } });
    if (!exists) return res.status(404).json({ error: "Recipe not found" });
  }
  return res.json(result);
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const id = Number.parseInt(String(req.params.id), 10);
  if (!Number.isFinite(id) || id < 1) {
    return res.status(400).json({ error: "Invalid recipe id" });
  }

  const recipe = await prisma.recipe.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      instructions: true,
      createdAt: true,
      authorId: true,
      author: { select: { id: true, username: true } },
      ingredients: {
        select: {
          id: true,
          amount: true,
          ingredient: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!recipe) {
    return res.status(404).json({ error: "Recipe not found" });
  }

  return res.json({ recipe });
}));

router.post("/", requireAuth, asyncHandler(async (req, res) => {
  const body = req.body ?? {};
  const created = validateRecipeCreate(body);
  const ing = validateRecipeIngredientLines(body);

  if (!created.valid) {
    return res.status(400).json({ error: "Validation failed", details: created.errors });
  }
  if (!ing.valid) {
    return res.status(400).json({ error: "Validation failed", details: ing.errors });
  }

  const lines = ing.provided && ing.lines ? ing.lines : [];
  const ingredientIds = lines.map((l) => l.ingredientId);
  if (ingredientIds.length && !(await assertIngredientIdsExist(ingredientIds))) {
    return res.status(400).json({
      error: "Validation failed",
      details: [{ field: "ingredients", message: "One or more ingredientId values do not exist" }],
    });
  }

  try {
    const recipe = await prisma.$transaction(async (tx) => {
      const r = await tx.recipe.create({
        data: {
          title: created.title,
          instructions: created.instructions,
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
      if (lines.length > 0) {
        await tx.recipeIngredient.createMany({
          data: lines.map((l) => ({
            recipeId: r.id,
            ingredientId: l.ingredientId,
            amount: l.amount,
          })),
        });
      }
      return r;
    });

    return res.status(201).json({ recipe });
  } catch (e) {
    if (e?.code === "P2003") {
      return res.status(400).json({
        error: "Validation failed",
        details: [{ field: "ingredients", message: "Invalid ingredient reference" }],
      });
    }
    throw e;
  }
}));

router.put("/:id", requireAuth, requireRecipeOwnerOrAdmin, asyncHandler(async (req, res) => {
  const id = req.recipeId;
  const body = req.body ?? {};
  const updated = validateRecipeUpdate(body);
  const ing = validateRecipeIngredientLines(body);

  if (!updated.valid) {
    return res.status(400).json({ error: "Validation failed", details: updated.errors });
  }
  if (!ing.valid) {
    return res.status(400).json({ error: "Validation failed", details: ing.errors });
  }

  const lines = ing.provided ? ing.lines ?? [] : null;
  if (lines !== null) {
    const ingredientIds = lines.map((l) => l.ingredientId);
    if (ingredientIds.length && !(await assertIngredientIdsExist(ingredientIds))) {
      return res.status(400).json({
        error: "Validation failed",
        details: [{ field: "ingredients", message: "One or more ingredientId values do not exist" }],
      });
    }
  }

  try {
    const recipe = await prisma.$transaction(async (tx) => {
      const r = await tx.recipe.update({
        where: { id },
        data: {
          title: updated.title,
          instructions: updated.instructions,
        },
        select: {
          id: true,
          title: true,
          instructions: true,
          createdAt: true,
          authorId: true,
        },
      });
      if (lines !== null) {
        await tx.recipeIngredient.deleteMany({ where: { recipeId: id } });
        if (lines.length > 0) {
          await tx.recipeIngredient.createMany({
            data: lines.map((l) => ({
              recipeId: id,
              ingredientId: l.ingredientId,
              amount: l.amount,
            })),
          });
        }
      }
      return r;
    });

    return res.json({ recipe });
  } catch (e) {
    if (e?.code === "P2025") {
      return res.status(404).json({ error: "Recipe not found" });
    }
    throw e;
  }
}));

router.delete("/:id", requireAuth, requireRecipeOwnerOrAdmin, asyncHandler(async (req, res) => {
  const id = req.recipeId;
  try {
    await prisma.recipe.delete({ where: { id } });
    return res.status(204).send();
  } catch (e) {
    if (e?.code === "P2025") {
      return res.status(404).json({ error: "Recipe not found" });
    }
    throw e;
  }
}));

export default router;
