const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

export async function apiFetch(path, options = {}) {
  const { headers: userHeaders, ...init } = options;
  const headers = { ...userHeaders };
  if (init.body != null) {
    headers["Content-Type"] = headers["Content-Type"] || "application/json";
  }
  const url = path.startsWith("http") ? path : `${API_BASE}${path}`;
  const res = await fetch(url, {
    credentials: "include",
    ...init,
    headers,
  });
  if (res.status === 204) {
    if (!res.ok) {
      const err = new Error(res.statusText || "Request failed");
      err.status = res.status;
      throw err;
    }
    return null;
  }

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }
  if (!res.ok) {
    const err = new Error(data?.error || res.statusText || "Request failed");
    err.status = res.status;
    err.details = data?.details;
    err.body = data;
    throw err;
  }
  return data;
}

export function registerUser(payload) {
  return apiFetch("/api/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload) {
  return apiFetch("/api/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function logoutUser() {
  return apiFetch("/api/logout", { method: "POST", body: "{}" });
}

export function fetchRecipes({ limit = 20, offset = 0, q, authorId } = {}) {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  const qs = typeof q === "string" ? q.trim() : "";
  if (qs) params.set("q", qs);
  if (authorId != null && authorId !== "" && Number(authorId) > 0) {
    params.set("authorId", String(authorId));
  }
  return apiFetch(`/api/recipes?${params}`);
}

export function fetchRecipe(id) {
  return apiFetch(`/api/recipes/${encodeURIComponent(String(id))}`);
}

export function createRecipe(payload) {
  return apiFetch("/api/recipes", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Upload a photo or PDF for recipe capture. Uses XMLHttpRequest because fetch has no upload progress.
 * @param {File} file
 * @param {(percent: number) => void} [onProgress]
 */
export function uploadCapture(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE}/api/capture/extract`);
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      let data = null;
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        data = { error: xhr.responseText };
      }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(data);
      const err = new Error(data?.error || `Upload failed (${xhr.status})`);
      err.status = xhr.status;
      reject(err);
    };
    xhr.onerror = () => reject(new Error("Network error while uploading"));
    const form = new FormData();
    form.append("file", file);
    onProgress?.(0);
    xhr.send(form);
  });
}

export function updateRecipe(id, payload) {
  return apiFetch(`/api/recipes/${encodeURIComponent(String(id))}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteRecipe(id) {
  return apiFetch(`/api/recipes/${encodeURIComponent(String(id))}`, {
    method: "DELETE",
  });
}

export function fetchIngredients({ limit = 200, offset = 0, q } = {}) {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  const qs = typeof q === "string" ? q.trim() : "";
  if (qs) params.set("q", qs);
  return apiFetch(`/api/ingredients?${params}`);
}

export function createIngredient(payload) {
  return apiFetch("/api/ingredients", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateIngredient(id, payload) {
  return apiFetch(`/api/ingredients/${encodeURIComponent(String(id))}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteIngredient(id) {
  return apiFetch(`/api/ingredients/${encodeURIComponent(String(id))}`, {
    method: "DELETE",
  });
}

export function fetchRecipesMatch({ ingredientIds = [], limit = 20, offset = 0 } = {}) {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  const ids = Array.isArray(ingredientIds) ? ingredientIds.filter((n) => Number(n) > 0) : [];
  if (ids.length) params.set("ingredientIds", ids.join(","));
  return apiFetch(`/api/recipes/match?${params}`);
}

/** Spoonacular proxy (optional server key). */
export function spoonacularByIngredients(ingredientsCommaSeparated, number = 10) {
  const params = new URLSearchParams({
    ingredients: ingredientsCommaSeparated,
    number: String(number),
  });
  return apiFetch(`/api/external/spoonacular/by-ingredients?${params}`);
}

export function spoonacularRecipeSummary(spoonacularId) {
  return apiFetch(`/api/external/spoonacular/recipes/${encodeURIComponent(String(spoonacularId))}/summary`);
}

export function spoonacularNutritionHint(title) {
  const params = new URLSearchParams({ title });
  return apiFetch(`/api/external/spoonacular/nutrition-hint?${params}`);
}

/** LLM tool-calling recipe assistant (OpenAI or mock mode on the API). */
export function askRecipeAssistant(message) {
  return apiFetch("/api/assistant/ask", {
    method: "POST",
    body: JSON.stringify({ message }),
  });
}

export function fetchSimilarRecipes(recipeId, limit = 5) {
  const params = new URLSearchParams({ limit: String(limit) });
  return apiFetch(`/api/recipes/${encodeURIComponent(String(recipeId))}/similar?${params}`);
}
