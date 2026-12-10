/**
 * Turn an edited capture draft into the POST /api/recipes payload.
 * The API rejects duplicate ingredientIds and empty amounts, and members can't add catalog
 * items, so: merge duplicates, default amounts to "to taste", and keep unmatched lines in the
 * instructions instead of dropping them.
 */

/**
 * @param {{ title: string, instructions: string,
 *   ingredients: { name: string, amount: string, ingredientId: number | null }[] }} draft
 * @returns {{ title: string, instructions: string, ingredients: { ingredientId: number, amount: string }[] }}
 */
export function draftToRecipePayload(draft) {
  const byId = new Map();
  const unmatched = [];

  for (const item of draft.ingredients || []) {
    const name = (item.name || "").trim();
    const amount = (item.amount || "").trim();
    if (!name) continue;
    if (item.ingredientId == null) {
      unmatched.push(amount ? `${amount} ${name}` : name);
      continue;
    }
    const prev = byId.get(item.ingredientId);
    const value = amount || "to taste";
    byId.set(item.ingredientId, prev ? `${prev} + ${value}` : value);
  }

  let instructions = (draft.instructions || "").trim();
  if (unmatched.length) {
    instructions = `${instructions}\n\nOther ingredients: ${unmatched.join(", ")}`.trim();
  }

  return {
    title: (draft.title || "").trim(),
    instructions,
    ingredients: [...byId].map(([ingredientId, amount]) => ({ ingredientId, amount })),
  };
}
