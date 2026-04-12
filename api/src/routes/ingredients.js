import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validateIngredientCreate, validateIngredientUpdate } from "../validation/ingredient.js";

const router = Router();

function parseId(param) {
  const id = Number.parseInt(String(param), 10);
  if (!Number.isFinite(id) || id < 1) return null;
  return id;
}

/** Case-insensitive duplicate check (SQLite; table/column names match Prisma migration). */
async function nameTakenCaseInsensitive(name, excludeId = null) {
  if (excludeId == null) {
    const rows = await prisma.$queryRaw`
      SELECT "id" FROM "Ingredient" WHERE LOWER("name") = LOWER(${name}) LIMIT 1
    `;
    return Array.isArray(rows) && rows.length > 0;
  }
  const rows = await prisma.$queryRaw`
    SELECT "id" FROM "Ingredient" WHERE LOWER("name") = LOWER(${name}) AND "id" != ${excludeId} LIMIT 1
  `;
  return Array.isArray(rows) && rows.length > 0;
}

router.get("/", async (req, res) => {
  const limitRaw = req.query.limit;
  const offsetRaw = req.query.offset;
  const qRaw = req.query.q;
  const q = typeof qRaw === "string" ? qRaw.trim() : "";

  const limit = Math.min(
    200,
    Math.max(1, Number.parseInt(String(limitRaw ?? "100"), 10) || 100)
  );
  const offset = Math.max(0, Number.parseInt(String(offsetRaw ?? "0"), 10) || 0);

  const where = q
    ? {
        name: { contains: q, mode: "insensitive" },
      }
    : {};

  const [items, total] = await Promise.all([
    prisma.ingredient.findMany({
      where,
      take: limit,
      skip: offset,
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.ingredient.count({ where }),
  ]);

  return res.json({ items, total, limit, offset });
});

router.post("/", requireAuth, requireRole("admin"), async (req, res) => {
  const { valid, errors, name } = validateIngredientCreate(req.body ?? {});
  if (!valid) {
    return res.status(400).json({ error: "Validation failed", details: errors });
  }

  if (await nameTakenCaseInsensitive(name)) {
    return res.status(409).json({ error: "An ingredient with this name already exists" });
  }

  try {
    const ingredient = await prisma.ingredient.create({
      data: { name },
      select: { id: true, name: true },
    });
    return res.status(201).json({ ingredient });
  } catch (e) {
    if (e?.code === "P2002") {
      return res.status(409).json({ error: "An ingredient with this name already exists" });
    }
    throw e;
  }
});

router.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id == null) {
    return res.status(400).json({ error: "Invalid ingredient id" });
  }

  const ingredient = await prisma.ingredient.findUnique({
    where: { id },
    select: { id: true, name: true },
  });

  if (!ingredient) {
    return res.status(404).json({ error: "Ingredient not found" });
  }

  return res.json({ ingredient });
});

router.put("/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const id = parseId(req.params.id);
  if (id == null) {
    return res.status(400).json({ error: "Invalid ingredient id" });
  }

  const { valid, errors, name } = validateIngredientUpdate(req.body ?? {});
  if (!valid) {
    return res.status(400).json({ error: "Validation failed", details: errors });
  }

  const existing = await prisma.ingredient.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return res.status(404).json({ error: "Ingredient not found" });
  }

  if (await nameTakenCaseInsensitive(name, id)) {
    return res.status(409).json({ error: "An ingredient with this name already exists" });
  }

  try {
    const ingredient = await prisma.ingredient.update({
      where: { id },
      data: { name },
      select: { id: true, name: true },
    });
    return res.json({ ingredient });
  } catch (e) {
    if (e?.code === "P2002") {
      return res.status(409).json({ error: "An ingredient with this name already exists" });
    }
    throw e;
  }
});

router.delete("/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const id = parseId(req.params.id);
  if (id == null) {
    return res.status(400).json({ error: "Invalid ingredient id" });
  }

  try {
    await prisma.ingredient.delete({ where: { id } });
    return res.status(204).send();
  } catch (e) {
    if (e?.code === "P2025") {
      return res.status(404).json({ error: "Ingredient not found" });
    }
    throw e;
  }
});

export default router;
