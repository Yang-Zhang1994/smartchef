/**
 * Shape check for drafts coming from the model or the parser.
 * Limits mirror POST /api/recipes (title ≤ 200, instructions ≤ 20000, ≤ 100 ingredients).
 */

const MAX_TITLE = 200;
const MAX_INSTRUCTIONS = 20000;
const MAX_INGREDIENTS = 100;

/** @returns {{ ok: true, draft: object } | { ok: false, error: string }} */
export function validateDraft(obj) {
  if (!obj || typeof obj !== "object") return { ok: false, error: "draft must be an object" };
  const { title, instructions, ingredients } = obj;
  if (typeof title !== "string") return { ok: false, error: "title must be a string" };
  if (typeof instructions !== "string") return { ok: false, error: "instructions must be a string" };
  if (!Array.isArray(ingredients)) return { ok: false, error: "ingredients must be an array" };

  const lines = [];
  for (const item of ingredients) {
    if (!item || typeof item.name !== "string" || (item.amount != null && typeof item.amount !== "string")) {
      return { ok: false, error: "each ingredient needs a string name and amount" };
    }
    const name = item.name.trim();
    if (name) lines.push({ name, amount: (item.amount ?? "").trim() });
  }

  return {
    ok: true,
    draft: {
      title: title.trim().slice(0, MAX_TITLE),
      instructions: instructions.trim().slice(0, MAX_INSTRUCTIONS),
      ingredients: lines.slice(0, MAX_INGREDIENTS),
    },
  };
}
