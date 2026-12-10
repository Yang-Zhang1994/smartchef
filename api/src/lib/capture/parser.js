/**
 * Rule-based recipe parser — the offline fallback when the LLM stage fails or is skipped.
 * Title = first non-empty line; sections are found by headings.
 */

const INGREDIENT_HEADING = /^(ingredients?)\s*:?\s*$/i;
const INSTRUCTION_HEADING = /^(instructions?|method|directions?|steps?|preparation)\s*:?\s*$/i;

const UNITS = [
  "cups?",
  "tbsp",
  "tsp",
  "tablespoons?",
  "teaspoons?",
  "g",
  "kg",
  "ml",
  "l",
  "oz",
  "lbs?",
  "cloves?",
  "pinch(?:es)?",
  "cans?",
  "slices?",
  "pieces?",
];

const QUANTITY = String.raw`(?:\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?|[½⅓⅔¼¾⅛])(?:\s*[½⅓⅔¼¾⅛])?`;
const AMOUNT_RE = new RegExp(String.raw`^(${QUANTITY}(?:\s*(?:${UNITS.join("|")})\b\.?)?)\s+(.+)$`, "i");
const BULLET_RE = /^\s*(?:[-*•·]|\d+[.)])\s*/;

/** @param {string} line @returns {{ name: string, amount: string }} */
export function splitIngredientLine(line) {
  const clean = line.replace(/^\s*[-*•·]\s*/, "").trim();
  const m = clean.match(AMOUNT_RE);
  if (!m) return { name: clean, amount: "" };
  return { name: m[2].trim(), amount: m[1].replace(/\s+/g, " ").trim() };
}

/**
 * @param {string} text
 * @returns {{ title: string, instructions: string, ingredients: { name: string, amount: string }[] }}
 */
export function parseRecipeText(text) {
  const lines = String(text ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim());
  const title = lines.find((l) => l) ?? "";

  let section = null;
  const ingredientLines = [];
  const instructionLines = [];
  let seenTitle = false;

  for (const line of lines) {
    if (!line) continue;
    if (!seenTitle && line === title) {
      seenTitle = true;
      continue;
    }
    if (INGREDIENT_HEADING.test(line)) {
      section = "ingredients";
      continue;
    }
    if (INSTRUCTION_HEADING.test(line)) {
      section = "instructions";
      continue;
    }
    if (section === "ingredients") ingredientLines.push(line);
    else if (section === "instructions") instructionLines.push(line.replace(BULLET_RE, "").trim());
  }

  return {
    title,
    ingredients: ingredientLines.map(splitIngredientLine).filter((l) => l.name),
    instructions: instructionLines.join("\n"),
  };
}
