/**
 * Tool definitions + executors for the recipe assistant (LLM tool calling).
 * Deps are injectable so Vitest can cover tool args / empty results without a live DB or OpenAI key.
 */

export const RECIPE_TOOL_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "search_recipes_by_text",
      description:
        "Search SmartChef recipes by title or instructions text. Use for cuisine or dish keywords.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Search text, e.g. fried rice, pasta, soup",
          },
          limit: {
            type: "integer",
            description: "Max recipes to return (1-10)",
            minimum: 1,
            maximum: 10,
          },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "match_recipes_by_ingredients",
      description:
        "Find recipes that use ALL of the named pantry ingredients (AND match against the catalog).",
      parameters: {
        type: "object",
        properties: {
          names: {
            type: "array",
            items: { type: "string" },
            description: "Ingredient names as the user said them, e.g. egg, rice, soy sauce",
          },
          limit: {
            type: "integer",
            description: "Max recipes to return (1-10)",
            minimum: 1,
            maximum: 10,
          },
        },
        required: ["names"],
      },
    },
  },
];

export function parseToolArguments(raw) {
  if (raw == null || raw === "") return {};
  if (typeof raw === "object") return raw;
  try {
    const parsed = JSON.parse(String(raw));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    const err = new Error("Invalid tool arguments JSON");
    err.code = "BAD_TOOL_ARGS";
    throw err;
  }
}

function clampLimit(raw, fallback = 5) {
  const n = Number.parseInt(String(raw ?? fallback), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(10, Math.max(1, n));
}

/**
 * @param {string} name
 * @param {unknown} rawArgs
 * @param {{
 *   searchRecipes: (q: string, limit: number) => Promise<object[]>,
 *   matchByIngredientNames: (names: string[], limit: number) => Promise<object>,
 * }} deps
 */
export async function executeRecipeTool(name, rawArgs, deps) {
  const args = parseToolArguments(rawArgs);

  if (name === "search_recipes_by_text") {
    const query = typeof args.query === "string" ? args.query.trim() : "";
    if (!query) {
      return { ok: false, error: "query is required", recipes: [] };
    }
    const limit = clampLimit(args.limit, 5);
    const recipes = await deps.searchRecipes(query, limit);
    return { ok: true, query, recipes };
  }

  if (name === "match_recipes_by_ingredients") {
    const names = Array.isArray(args.names)
      ? args.names.map((n) => String(n).trim()).filter(Boolean)
      : [];
    if (names.length === 0) {
      return { ok: false, error: "names must be a non-empty array", recipes: [], unresolved: [] };
    }
    const limit = clampLimit(args.limit, 5);
    const result = await deps.matchByIngredientNames(names, limit);
    return { ok: true, ...result };
  }

  return { ok: false, error: `Unknown tool: ${name}` };
}

/** Prisma-backed deps used by the HTTP route. */
export function createPrismaRecipeToolDeps(prisma) {
  return {
    async searchRecipes(query, limit) {
      return prisma.recipe.findMany({
        where: {
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { instructions: { contains: query, mode: "insensitive" } },
          ],
        },
        take: limit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          author: { select: { username: true } },
        },
      });
    },

    async matchByIngredientNames(names, limit) {
      const unresolved = [];
      const ids = [];
      for (const name of names) {
        const rows = await prisma.ingredient.findMany({
          where: { name: { equals: name, mode: "insensitive" } },
          take: 1,
          select: { id: true, name: true },
        });
        if (rows.length === 0) {
          unresolved.push(name);
        } else {
          ids.push(rows[0].id);
        }
      }

      if (ids.length === 0) {
        return { recipes: [], matchedIngredientIds: [], unresolved, names };
      }

      const recipes = await prisma.recipe.findMany({
        where: {
          AND: ids.map((ingredientId) => ({
            ingredients: { some: { ingredientId } },
          })),
        },
        take: limit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          author: { select: { username: true } },
        },
      });

      return {
        recipes,
        matchedIngredientIds: ids,
        unresolved,
        names,
      };
    },
  };
}
