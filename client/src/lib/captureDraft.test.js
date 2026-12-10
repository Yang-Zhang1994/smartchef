import { describe, expect, it } from "vitest";
import { draftToRecipePayload } from "./captureDraft.js";

const line = (name, amount, ingredientId) => ({ name, amount, ingredientId, matched: ingredientId != null });

describe("draftToRecipePayload", () => {
  it("keeps instructions unchanged when every ingredient matched", () => {
    const payload = draftToRecipePayload({
      title: " Garlic Rice ",
      instructions: "Cook rice.",
      ingredients: [line("garlic", "2 cloves", 7), line("rice", "1 cup", 9)],
    });
    expect(payload).toEqual({
      title: "Garlic Rice",
      instructions: "Cook rice.",
      ingredients: [
        { ingredientId: 7, amount: "2 cloves" },
        { ingredientId: 9, amount: "1 cup" },
      ],
    });
  });

  it("merges lines that matched the same catalog ingredient", () => {
    const payload = draftToRecipePayload({
      title: "x",
      instructions: "y",
      ingredients: [line("garlic", "2 cloves", 7), line("garlic powder", "1 tsp", 7)],
    });
    expect(payload.ingredients).toEqual([{ ingredientId: 7, amount: "2 cloves + 1 tsp" }]);
  });

  it("turns an empty amount into 'to taste'", () => {
    const payload = draftToRecipePayload({ title: "x", instructions: "y", ingredients: [line("salt", "", 1)] });
    expect(payload.ingredients).toEqual([{ ingredientId: 1, amount: "to taste" }]);
  });

  it("appends unmatched ingredients to the instructions", () => {
    const payload = draftToRecipePayload({
      title: "x",
      instructions: "Stir.",
      ingredients: [line("garlic", "1 clove", 7), line("fish sauce", "1 tbsp", null), line("lime leaves", "", null)],
    });
    expect(payload.ingredients).toEqual([{ ingredientId: 7, amount: "1 clove" }]);
    expect(payload.instructions).toBe("Stir.\n\nOther ingredients: 1 tbsp fish sauce, lime leaves");
  });

  it("skips blank ingredient rows the user left in the card", () => {
    const payload = draftToRecipePayload({ title: "x", instructions: "y", ingredients: [line("  ", "", null)] });
    expect(payload.ingredients).toEqual([]);
    expect(payload.instructions).toBe("y");
  });
});
