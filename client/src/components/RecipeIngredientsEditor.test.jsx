import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RecipeIngredientsEditor, { buildIngredientsPayload } from "./RecipeIngredientsEditor.jsx";

describe("buildIngredientsPayload", () => {
  it("keeps rows with positive ingredient id and non-empty amount", () => {
    expect(buildIngredientsPayload([{ ingredientId: 2, amount: "1 cup" }])).toEqual([
      { ingredientId: 2, amount: "1 cup" },
    ]);
  });

  it("drops rows with zero id, blank amount, or whitespace-only amount", () => {
    expect(buildIngredientsPayload([{ ingredientId: 0, amount: "1" }])).toEqual([]);
    expect(buildIngredientsPayload([{ ingredientId: 1, amount: "" }])).toEqual([]);
    expect(buildIngredientsPayload([{ ingredientId: 1, amount: "   " }])).toEqual([]);
  });
});

describe("RecipeIngredientsEditor", () => {
  const catalog = [
    { id: 1, name: "Salt" },
    { id: 2, name: "Water" },
  ];

  it("shows empty state and adds a row when the add button is used", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <RecipeIngredientsEditor catalog={catalog} lines={[]} onChange={onChange} disabled={false} />
    );

    expect(screen.getByText(/no ingredients added yet/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /add ingredient row/i }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith([{ ingredientId: 0, amount: "" }]);
  });

  it("calls onChange when amount field changes", () => {
    const onChange = vi.fn();

    render(
      <RecipeIngredientsEditor
        catalog={catalog}
        lines={[{ ingredientId: 1, amount: "" }]}
        onChange={onChange}
        disabled={false}
      />
    );

    const amount = screen.getByRole("textbox", { name: /amount for row 1/i });
    fireEvent.change(amount, { target: { value: "2 tsp" } });
    expect(onChange).toHaveBeenCalledWith([{ ingredientId: 1, amount: "2 tsp" }]);
  });
});
