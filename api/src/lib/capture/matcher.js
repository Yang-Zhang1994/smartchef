/**
 * Link extracted ingredient names to the admin-managed catalog.
 */

/** Lowercase, drop punctuation and a trailing plural "s"/"es". */
export function normalizeName(s) {
  const base = String(s ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return base
    .split(" ")
    .map((w) => (w.length > 3 && /oes$/.test(w) ? w.slice(0, -2) : w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w))
    .join(" ");
}

/**
 * @param {{ name: string, amount: string }[]} lines
 * @param {{ id: number, name: string }[]} catalog
 */
export function matchIngredients(lines, catalog) {
  const entries = catalog
    .map((c) => ({ id: c.id, key: normalizeName(c.name) }))
    // Longest names first so "soy sauce" wins over "soy".
    .sort((a, b) => b.key.length - a.key.length);
  const exact = new Map(entries.map((e) => [e.key, e.id]));

  return lines.map(({ name, amount }) => {
    const key = normalizeName(name);
    let id = exact.get(key) ?? null;
    if (id == null) {
      const hit = entries.find((e) => e.key && ` ${key} `.includes(` ${e.key} `));
      id = hit ? hit.id : null;
    }
    return { name, amount, ingredientId: id, matched: id != null };
  });
}
