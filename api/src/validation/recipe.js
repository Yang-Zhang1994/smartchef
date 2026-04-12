function parseTitleInstructions(body) {
  const errors = [];
  const title =
    typeof body.title === "string" ? body.title.trim() : String(body.title ?? "");
  const instructions =
    typeof body.instructions === "string"
      ? body.instructions.trim()
      : String(body.instructions ?? "");

  if (!title) {
    errors.push({ field: "title", message: "Title is required" });
  }
  if (title.length > 200) {
    errors.push({ field: "title", message: "Title must be at most 200 characters" });
  }
  if (!instructions) {
    errors.push({ field: "instructions", message: "Instructions are required" });
  }
  if (instructions.length > 20000) {
    errors.push({
      field: "instructions",
      message: "Instructions must be at most 20000 characters",
    });
  }

  return { errors, title, instructions };
}

export function validateRecipeCreate(body) {
  const { errors, title, instructions } = parseTitleInstructions(body ?? {});
  return { valid: errors.length === 0, errors, title, instructions };
}

export function validateRecipeUpdate(body) {
  return validateRecipeCreate(body);
}

/**
 * Optional `ingredients` on create/update: [{ ingredientId, amount }, ...]
 * If omitted/null, lines is [] and replace flag is false for "omit" semantics handled by caller.
 */
export function validateRecipeIngredientLines(body) {
  const errors = [];
  const raw = body?.ingredients;

  if (raw === undefined) {
    return { valid: true, errors: [], lines: null, provided: false };
  }
  if (raw === null) {
    return { valid: false, errors: [{ field: "ingredients", message: "ingredients cannot be null" }], lines: null, provided: true };
  }
  if (!Array.isArray(raw)) {
    return {
      valid: false,
      errors: [{ field: "ingredients", message: "ingredients must be an array" }],
      lines: null,
      provided: true,
    };
  }
  if (raw.length > 100) {
    errors.push({ field: "ingredients", message: "At most 100 ingredient lines allowed" });
  }

  const lines = [];
  for (let i = 0; i < raw.length; i++) {
    const row = raw[i];
    const ingId = Number(row?.ingredientId);
    const amountStr =
      typeof row?.amount === "string" ? row.amount.trim() : String(row?.amount ?? "").trim();

    if (!Number.isInteger(ingId) || ingId < 1) {
      errors.push({
        field: `ingredients[${i}].ingredientId`,
        message: "Valid ingredientId is required",
      });
    }
    if (!amountStr) {
      errors.push({
        field: `ingredients[${i}].amount`,
        message: "Amount is required",
      });
    }
    if (amountStr.length > 120) {
      errors.push({
        field: `ingredients[${i}].amount`,
        message: "Amount must be at most 120 characters",
      });
    }
    lines.push({ ingredientId: ingId, amount: amountStr });
  }

  const seen = new Set();
  for (const l of lines) {
    if (seen.has(l.ingredientId)) {
      errors.push({ field: "ingredients", message: "Duplicate ingredientId in list" });
      break;
    }
    seen.add(l.ingredientId);
  }

  return {
    valid: errors.length === 0,
    errors,
    lines: errors.length === 0 ? lines : [],
    provided: true,
  };
}
