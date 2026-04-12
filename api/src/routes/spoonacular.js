import { Router } from "express";
import {
  isSpoonacularConfigured,
  simplifyNutrients,
  spoonacularFetch,
} from "../lib/spoonacular.js";

const router = Router();

function notConfigured(res) {
  return res.status(503).json({
    error: "Spoonacular is not configured",
    code: "MISSING_KEY",
    hint:
      "Set SPOONACULAR_API_KEY (official API) or RAPIDAPI_KEY with SPOONACULAR_USE_RAPIDAPI=true — see api/.env.example.",
  });
}

router.get("/by-ingredients", async (req, res) => {
  if (!isSpoonacularConfigured()) return notConfigured(res);

  const raw = req.query.ingredients;
  const ingredients = typeof raw === "string" ? raw.trim() : "";
  if (!ingredients || ingredients.length > 400) {
    return res.status(400).json({
      error: "ingredients query is required (comma-separated names, max 400 chars)",
    });
  }

  const number = Math.min(
    15,
    Math.max(1, Number.parseInt(String(req.query.number ?? "10"), 10) || 10)
  );

  try {
    const data = await spoonacularFetch("/recipes/findByIngredients", {
      ingredients,
      number: String(number),
      ranking: "1",
      ignorePantry: "true",
    });
    return res.json({
      source: "spoonacular",
      endpoint: "findByIngredients",
      items: Array.isArray(data) ? data : [],
    });
  } catch (e) {
    if (e.code === "MISSING_KEY") return notConfigured(res);
    if (e.name === "AbortError") {
      return res.status(504).json({ error: "Spoonacular request timed out" });
    }
    const status = e.status >= 400 && e.status < 600 ? e.status : 502;
    return res.status(status).json({
      error: e.message || "Spoonacular request failed",
    });
  }
});

router.get("/recipes/:id/summary", async (req, res) => {
  if (!isSpoonacularConfigured()) return notConfigured(res);

  const id = Number.parseInt(String(req.params.id), 10);
  if (!Number.isFinite(id) || id < 1) {
    return res.status(400).json({ error: "Invalid Spoonacular recipe id" });
  }

  try {
    const info = await spoonacularFetch(`/recipes/${id}/information`, {
      includeNutrition: "true",
    });

    const nutrition = simplifyNutrients(info.nutrition);

    return res.json({
      source: "spoonacular",
      id: info.id,
      title: info.title,
      image: info.image,
      sourceUrl: info.sourceUrl,
      readyInMinutes: info.readyInMinutes,
      servings: info.servings,
      summary: typeof info.summary === "string" ? info.summary.replace(/<[^>]+>/g, "").slice(0, 400) : null,
      nutrition,
    });
  } catch (e) {
    if (e.code === "MISSING_KEY") return notConfigured(res);
    if (e.name === "AbortError") {
      return res.status(504).json({ error: "Spoonacular request timed out" });
    }
    const status = e.status === 404 ? 404 : e.status >= 400 && e.status < 600 ? e.status : 502;
    return res.status(status).json({
      error: e.message || "Could not load Spoonacular recipe",
    });
  }
});

router.get("/nutrition-hint", async (req, res) => {
  if (!isSpoonacularConfigured()) return notConfigured(res);

  const title = typeof req.query.title === "string" ? req.query.title.trim() : "";
  if (!title || title.length > 200) {
    return res.status(400).json({ error: "title query is required (max 200 chars)" });
  }

  try {
    const search = await spoonacularFetch("/recipes/complexSearch", {
      query: title.slice(0, 120),
      number: "1",
      addRecipeInformation: "false",
    });

    const first = search?.results?.[0];
    if (!first?.id) {
      return res.json({ source: "spoonacular", match: null });
    }

    const info = await spoonacularFetch(`/recipes/${first.id}/information`, {
      includeNutrition: "true",
    });

    return res.json({
      source: "spoonacular",
      match: {
        spoonacularId: info.id,
        title: info.title,
        image: info.image,
        sourceUrl: info.sourceUrl,
        nutrition: simplifyNutrients(info.nutrition),
      },
    });
  } catch (e) {
    if (e.code === "MISSING_KEY") return notConfigured(res);
    if (e.name === "AbortError") {
      return res.status(504).json({ error: "Spoonacular request timed out" });
    }
    const status = e.status >= 400 && e.status < 600 ? e.status : 502;
    return res.status(status).json({
      error: e.message || "Spoonacular nutrition hint failed",
    });
  }
});

export default router;
