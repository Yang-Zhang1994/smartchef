/**
 * Tool definitions + executors for the recipe assistant (LLM tool calling).
 * Deps are injectable so Vitest can cover tool args / empty results without a live DB or OpenAI key.
 */

import { searchFaq, searchProductDocs } from "./contentCorpus.js";
import { findSimilarRecipes } from "./recommendations.js";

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
  {
    type: "function",
    function: {
      name: "search_faq",
      description:
        "Search SmartChef FAQ for product/how-to questions (accounts, assistant, privacy, search).",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "FAQ search text" },
          limit: { type: "integer", minimum: 1, maximum: 5 },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_product_docs",
      description:
        "Search SmartChef product documentation chunks (overview, assistant guide, workflows).",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Documentation search text" },
          limit: { type: "integer", minimum: 1, maximum: 5 },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "recommend_similar_recipes",
      description:
        "Recommend catalog recipes similar to a given recipe id (shared ingredients).",
      parameters: {
        type: "object",
        properties: {
          recipeId: { type: "integer", description: "Base recipe id" },
          limit: { type: "integer", minimum: 1, maximum: 10 },
        },
        required: ["recipeId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_my_recipes",
      description:
        "List recipes authored by the signed-in user. Only available after login; the user is taken from the session.",
      parameters: {
        type: "object",
        properties: {
          limit: { type: "integer", minimum: 1, maximum: 10 },
        },
      },
    },
  },
];

const EVERYONE = ["guest", "user", "admin"];

/** Which roles may call each tool. Tools missing here are rejected as unknown. */
export const TOOL_ROLES = {
  search_recipes_by_text: EVERYONE,
  match_recipes_by_ingredients: EVERYONE,
  search_faq: EVERYONE,
  search_product_docs: EVERYONE,
  recommend_similar_recipes: EVERYONE,
  list_my_recipes: ["user", "admin"],
};

export function normalizeRole(role) {
  return role === "user" || role === "admin" ? role : "guest";
}

/** Tool definitions the model may see for this role. */
export function toolsForRole(role) {
  const r = normalizeRole(role);
  return RECIPE_TOOL_DEFINITIONS.filter((t) => TOOL_ROLES[t.function.name]?.includes(r));
}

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
 *   searchFaq?: (query: string, limit: number) => object[],
 *   searchProductDocs?: (query: string, limit: number) => object[],
 *   recommendSimilar?: (recipeId: number, limit: number) => Promise<object>,
 *   listRecipesByAuthor?: (userId: number, limit: number) => Promise<object[]>,
 * }} deps
 * @param {{ role?: string, userId?: number | null }} [caller] identity from the session, never from model arguments
 */
export async function executeRecipeTool(name, rawArgs, deps, caller = {}) {
  const allowedRoles = TOOL_ROLES[name];
  if (!allowedRoles) {
    return { ok: false, error: `Unknown tool: ${name}` };
  }
  const role = normalizeRole(caller.role);
  if (!allowedRoles.includes(role)) {
    return { ok: false, error: `Forbidden: ${name} requires login`, recipes: [] };
  }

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

  if (name === "search_faq") {
    const query = typeof args.query === "string" ? args.query.trim() : "";
    if (!query) return { ok: false, error: "query is required", faq: [] };
    const limit = clampLimit(args.limit, 3);
    const faq = deps.searchFaq ? deps.searchFaq(query, limit) : searchFaq(query, limit);
    return { ok: true, query, faq };
  }

  if (name === "search_product_docs") {
    const query = typeof args.query === "string" ? args.query.trim() : "";
    if (!query) return { ok: false, error: "query is required", docs: [] };
    const limit = clampLimit(args.limit, 3);
    const docs = deps.searchProductDocs
      ? deps.searchProductDocs(query, limit)
      : searchProductDocs(query, limit);
    return { ok: true, query, docs };
  }

  if (name === "recommend_similar_recipes") {
    const recipeId = Number.parseInt(String(args.recipeId), 10);
    if (!Number.isFinite(recipeId) || recipeId < 1) {
      return { ok: false, error: "recipeId is required", recipes: [] };
    }
    const limit = clampLimit(args.limit, 5);
    if (!deps.recommendSimilar) {
      return { ok: false, error: "recommendSimilar not configured", recipes: [] };
    }
    const result = await deps.recommendSimilar(recipeId, limit);
    return { ok: true, ...result };
  }

  if (name === "list_my_recipes") {
    const userId = Number.parseInt(String(caller.userId), 10);
    if (!Number.isFinite(userId) || userId < 1) {
      return { ok: false, error: "Forbidden: list_my_recipes requires login", recipes: [] };
    }
    if (!deps.listRecipesByAuthor) {
      return { ok: false, error: "listRecipesByAuthor not configured", recipes: [] };
    }
    const limit = clampLimit(args.limit, 5);
    const recipes = await deps.listRecipesByAuthor(userId, limit);
    return { ok: true, recipes };
  }

  return { ok: false, error: `Unknown tool: ${name}` };
}

/** Prisma-backed deps used by the HTTP route. */
export function createPrismaRecipeToolDeps(prisma) {
  const base = {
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

  return {
    ...base,
    listRecipesByAuthor: (userId, limit) =>
      prisma.recipe.findMany({
        where: { authorId: userId },
        take: limit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          author: { select: { username: true } },
        },
      }),
    searchFaq: (query, limit) => searchFaq(query, limit),
    searchProductDocs: (query, limit) => searchProductDocs(query, limit),
    recommendSimilar: (recipeId, limit) => findSimilarRecipes(prisma, recipeId, limit),
  };
}
