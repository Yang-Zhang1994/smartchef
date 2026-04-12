/**
 * lines: { ingredientId: number (0 = none), amount: string }[]
 */
export default function RecipeIngredientsEditor({ catalog, lines, onChange, disabled }) {
  function optionsForIndex(index) {
    const row = lines[index];
    return catalog.filter(
      (ing) =>
        ing.id === row.ingredientId ||
        !lines.some((l, idx) => idx !== index && l.ingredientId === ing.id)
    );
  }

  function updateRow(index, patch) {
    const next = lines.map((row, i) => (i === index ? { ...row, ...patch } : row));
    onChange(next);
  }

  function removeRow(index) {
    onChange(lines.filter((_, i) => i !== index));
  }

  function addRow() {
    onChange([...lines, { ingredientId: 0, amount: "" }]);
  }

  return (
    <div className="form-group">
      <span className="form-label-text" id="recipe-ing-label">
        Ingredients
      </span>
      <p className="form-hint">
        Pick from the pantry list and enter an amount (e.g. 2 eggs, 1 cup). Admins maintain the global ingredient
        list.
      </p>
      {lines.length === 0 ? (
        <p className="form-hint form-hint--muted">No ingredients added yet.</p>
      ) : null}
      <ul className="ingredient-editor-list">
        {lines.map((row, index) => {
          const opts = optionsForIndex(index);
          return (
            <li key={index} className="ingredient-editor-row">
              <select
                aria-label={`Ingredient ${index + 1}`}
                value={row.ingredientId || ""}
                disabled={disabled}
                onChange={(e) => {
                  const v = Number.parseInt(e.target.value, 10);
                  updateRow(index, { ingredientId: Number.isFinite(v) && v > 0 ? v : 0 });
                }}
              >
                <option value="">Select ingredient…</option>
                {opts.map((ing) => (
                  <option key={ing.id} value={ing.id}>
                    {ing.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                aria-label={`Amount for row ${index + 1}`}
                placeholder="Amount"
                value={row.amount}
                disabled={disabled}
                onChange={(e) => updateRow(index, { amount: e.target.value })}
              />
              <button
                type="button"
                className="btn btn-secondary ingredient-remove-btn"
                disabled={disabled}
                onClick={() => removeRow(index)}
              >
                Remove
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        className="btn btn-secondary add-ingredient-row-btn"
        disabled={disabled}
        onClick={addRow}
      >
        Add ingredient row
      </button>
    </div>
  );
}

export function buildIngredientsPayload(lines) {
  const out = [];
  for (const row of lines) {
    const id = row.ingredientId;
    const amount = typeof row.amount === "string" ? row.amount.trim() : "";
    if (typeof id === "number" && id > 0 && amount) {
      out.push({ ingredientId: id, amount });
    }
  }
  return out;
}
