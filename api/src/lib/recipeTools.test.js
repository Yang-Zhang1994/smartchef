import { describe, expect, it, vi } from "vitest";
import {
  executeRecipeTool,
  parseToolArguments,
  RECIPE_TOOL_DEFINITIONS,
  toolsForRole,
} from "./recipeTools.js";

describe("parseToolArguments", () => {
  it("parses JSON strings and objects", () => {
    expect(parseToolArguments('{"query":"rice"}')).toEqual({ query: "rice" });
    expect(parseToolArguments({ query: "rice" })).toEqual({ query: "rice" });
    expect(parseToolArguments("")).toEqual({});
  });

  it("rejects invalid JSON", () => {
    expect(() => parseToolArguments("{broken")).toThrow(/Invalid tool arguments/);
  });
});

describe("RECIPE_TOOL_DEFINITIONS", () => {
  it("exposes search and match tools for the model", () => {
    const names = RECIPE_TOOL_DEFINITIONS.map((t) => t.function.name);
    expect(names).toContain("search_recipes_by_text");
    expect(names).toContain("match_recipes_by_ingredients");
  });
});

describe("executeRecipeTool", () => {
  it("search_recipes_by_text requires query and returns recipes from deps", async () => {
    const searchRecipes = vi.fn().mockResolvedValue([{ id: 1, title: "Egg Fried Rice" }]);
    const matchByIngredientNames = vi.fn();

    const empty = await executeRecipeTool(
      "search_recipes_by_text",
      { query: "  " },
      { searchRecipes, matchByIngredientNames }
    );
    expect(empty.ok).toBe(false);
    expect(searchRecipes).not.toHaveBeenCalled();

    const ok = await executeRecipeTool(
      "search_recipes_by_text",
      '{"query":"fried rice","limit":3}',
      { searchRecipes, matchByIngredientNames }
    );
    expect(ok.ok).toBe(true);
    expect(ok.recipes).toHaveLength(1);
    expect(searchRecipes).toHaveBeenCalledWith("fried rice", 3);
  });

  it("match_recipes_by_ingredients rejects empty names and forwards pantry lists", async () => {
    const searchRecipes = vi.fn();
    const matchByIngredientNames = vi
      .fn()
      .mockResolvedValue({
        recipes: [{ id: 9, title: "Garlic Rice" }],
        matchedIngredientIds: [2, 3],
        unresolved: [],
        names: ["garlic", "rice"],
      });

    const bad = await executeRecipeTool(
      "match_recipes_by_ingredients",
      { names: [] },
      { searchRecipes, matchByIngredientNames }
    );
    expect(bad.ok).toBe(false);
    expect(matchByIngredientNames).not.toHaveBeenCalled();

    const ok = await executeRecipeTool(
      "match_recipes_by_ingredients",
      { names: ["garlic", "rice"], limit: 4 },
      { searchRecipes, matchByIngredientNames }
    );
    expect(ok.ok).toBe(true);
    expect(ok.recipes[0].title).toBe("Garlic Rice");
    expect(matchByIngredientNames).toHaveBeenCalledWith(["garlic", "rice"], 4);
  });
});

describe("tool RBAC", () => {
  const names = (role) => toolsForRole(role).map((t) => t.function.name);

  it("hides login-only tools from guests and unknown roles", () => {
    expect(names("guest")).not.toContain("list_my_recipes");
    expect(names("superuser")).not.toContain("list_my_recipes");
    expect(names("user")).toContain("list_my_recipes");
    expect(names("admin")).toContain("list_my_recipes");
    expect(names("guest")).toContain("search_recipes_by_text");
  });

  it("refuses a login-only tool for a guest even if the model calls it", async () => {
    const listRecipesByAuthor = vi.fn();

    const result = await executeRecipeTool(
      "list_my_recipes",
      { limit: 3 },
      { listRecipesByAuthor },
      { role: "guest", userId: null }
    );

    expect(result).toMatchObject({ ok: false, recipes: [] });
    expect(result.error).toMatch(/Forbidden/);
    expect(listRecipesByAuthor).not.toHaveBeenCalled();
  });

  it("scopes list_my_recipes to the session user, ignoring ids from the model", async () => {
    const listRecipesByAuthor = vi.fn().mockResolvedValue([{ id: 4, title: "My Soup" }]);

    const result = await executeRecipeTool(
      "list_my_recipes",
      '{"limit":2,"userId":999}',
      { listRecipesByAuthor },
      { role: "user", userId: 42 }
    );

    expect(result).toEqual({ ok: true, recipes: [{ id: 4, title: "My Soup" }] });
    expect(listRecipesByAuthor).toHaveBeenCalledWith(42, 2);
  });
});
