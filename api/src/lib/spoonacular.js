const OFFICIAL_BASE = "https://api.spoonacular.com";
const RAPID_DEFAULT_HOST = "spoonacular-recipe-food-nutrition-v1.p.rapidapi.com";
const RAPID_BASE = `https://${RAPID_DEFAULT_HOST}`;

function useRapidApi() {
  return process.env.SPOONACULAR_USE_RAPIDAPI === "true" || process.env.SPOONACULAR_USE_RAPIDAPI === "1";
}

export function isSpoonacularConfigured() {
  if (useRapidApi()) {
    return Boolean(process.env.RAPIDAPI_KEY?.trim());
  }
  return Boolean(process.env.SPOONACULAR_API_KEY?.trim());
}

export async function spoonacularFetch(path, searchParams) {
  const rapid = useRapidApi();
  const base = rapid ? RAPID_BASE : OFFICIAL_BASE;
  const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);

  const initHeaders = {};

  if (rapid) {
    const rk = process.env.RAPIDAPI_KEY?.trim();
    if (!rk) {
      const err = new Error("RAPIDAPI_KEY is not set (SPOONACULAR_USE_RAPIDAPI is enabled)");
      err.code = "MISSING_KEY";
      throw err;
    }
    initHeaders["X-RapidAPI-Key"] = rk;
    initHeaders["X-RapidAPI-Host"] =
      process.env.RAPIDAPI_HOST?.trim() || RAPID_DEFAULT_HOST;
  } else {
    const key = process.env.SPOONACULAR_API_KEY?.trim();
    if (!key) {
      const err = new Error("SPOONACULAR_API_KEY is not set");
      err.code = "MISSING_KEY";
      throw err;
    }
    url.searchParams.set("apiKey", key);
  }

  if (searchParams) {
    for (const [k, v] of Object.entries(searchParams)) {
      if (v !== undefined && v !== null && v !== "") {
        url.searchParams.set(k, String(v));
      }
    }
  }

  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 14_000);
  let res;
  try {
    res = await fetch(url, { signal: ctrl.signal, headers: initHeaders });
  } finally {
    clearTimeout(t);
  }

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }

  if (!res.ok) {
    const err = new Error(data?.message || data?.status || res.statusText || "Spoonacular request failed");
    err.status = res.status;
    err.body = data;
    throw err;
  }

  return data;
}

export function simplifyNutrients(nutrition) {
  if (!nutrition?.nutrients?.length) return null;
  const list = nutrition.nutrients;
  const by = (sub) =>
    list.find((n) => typeof n.name === "string" && n.name.toLowerCase().includes(sub));
  const exact = (name) => list.find((n) => n.name === name);

  const calories = exact("Calories") || by("calorie");
  const protein = exact("Protein") || by("protein");
  const fat = exact("Fat") || by("fat");
  const carbs = exact("Carbohydrates") || by("carbohydrate");

  const row = (n) => (n ? { name: n.name, amount: n.amount, unit: n.unit } : null);

  return {
    calories: row(calories),
    protein: row(protein),
    fat: row(fat),
    carbohydrates: row(carbs),
  };
}
