function normalizeName(body) {
  return typeof body?.name === "string" ? body.name.trim() : String(body?.name ?? "");
}

function validateNameField(name) {
  const errors = [];
  if (!name) {
    errors.push({ field: "name", message: "Name is required" });
  }
  if (name.length > 120) {
    errors.push({ field: "name", message: "Name must be at most 120 characters" });
  }
  return errors;
}

export function validateIngredientCreate(body) {
  const name = normalizeName(body);
  const errors = validateNameField(name);
  return { valid: errors.length === 0, errors, name };
}

export function validateIngredientUpdate(body) {
  const name = normalizeName(body);
  const errors = validateNameField(name);
  return { valid: errors.length === 0, errors, name };
}
