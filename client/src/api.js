export async function apiFetch(path, options = {}) {
  const { headers: userHeaders, ...init } = options;
  const headers = { ...userHeaders };
  if (init.body != null) {
    headers["Content-Type"] = headers["Content-Type"] || "application/json";
  }
  const res = await fetch(path, {
    credentials: "include",
    ...init,
    headers,
  });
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

export function fetchRecipes({ limit = 20, offset = 0 } = {}) {
  const q = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  return apiFetch(`/api/recipes?${q}`);
}

export function createRecipe(payload) {
  return apiFetch("/api/recipes", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
