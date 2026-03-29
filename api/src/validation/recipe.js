export function validateRecipeCreate(body) {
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

  return { valid: errors.length === 0, errors, title, instructions };
}
