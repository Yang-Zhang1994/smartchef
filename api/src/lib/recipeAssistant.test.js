import { describe, expect, it, vi } from "vitest";
import { runRecipeAssistant } from "./recipeAssistant.js";

describe("runRecipeAssistant", () => {
  it("rejects empty messages", async () => {
    await expect(
      runRecipeAssistant({
        message: "   ",
        chat: vi.fn(),
        toolDeps: {},
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("executes tool calls then returns the final model answer with sources", async () => {
    const chat = vi
      .fn()
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              role: "assistant",
              content: null,
              tool_calls: [
                {
                  id: "call_1",
                  type: "function",
                  function: {
                    name: "search_recipes_by_text",
                    arguments: JSON.stringify({ query: "pasta", limit: 2 }),
                  },
                },
              ],
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              role: "assistant",
              content: "Try Tomato Pasta (#7).",
            },
          },
        ],
      });

    const toolDeps = {
      searchRecipes: vi.fn().mockResolvedValue([
        { id: 7, title: "Tomato Pasta", author: { username: "cook" } },
      ]),
      matchByIngredientNames: vi.fn(),
    };

    const result = await runRecipeAssistant({
      message: "What pasta dishes do you have?",
      chat,
      toolDeps,
    });

    expect(toolDeps.searchRecipes).toHaveBeenCalledWith("pasta", 2);
    expect(result.toolCalls).toHaveLength(1);
    expect(result.toolCalls[0].name).toBe("search_recipes_by_text");
    expect(result.answer).toBe("Try Tomato Pasta (#7).");
    expect(result.sources).toEqual([
      { id: 7, title: "Tomato Pasta", author: { username: "cook" } },
    ]);
    expect(chat).toHaveBeenCalledTimes(2);
  });

  it("returns a final answer on the first round when the model skips tools", async () => {
    const chat = vi.fn().mockResolvedValue({
      choices: [
        {
          message: {
            role: "assistant",
            content: "Ask me about ingredients or a dish name.",
          },
        },
      ],
    });

    const result = await runRecipeAssistant({
      message: "hello",
      chat,
      toolDeps: {
        searchRecipes: vi.fn(),
        matchByIngredientNames: vi.fn(),
      },
    });

    expect(result.answer).toContain("Ask me");
    expect(result.toolCalls).toHaveLength(0);
    expect(result.sources).toHaveLength(0);
  });

  it("offers guests only guest tools and refuses a forced login-only call", async () => {
    const chat = vi
      .fn()
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              role: "assistant",
              content: null,
              tool_calls: [
                {
                  id: "call_mine",
                  type: "function",
                  function: { name: "list_my_recipes", arguments: "{}" },
                },
              ],
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        choices: [{ message: { role: "assistant", content: "Please log in." } }],
      });
    const listRecipesByAuthor = vi.fn();

    const result = await runRecipeAssistant({
      message: "show my recipes",
      chat,
      toolDeps: { listRecipesByAuthor },
    });

    const offered = chat.mock.calls[0][1].map((t) => t.function.name);
    expect(offered).not.toContain("list_my_recipes");
    expect(result.toolCalls[0].result.error).toMatch(/Forbidden/);
    expect(result.sources).toEqual([]);
    expect(listRecipesByAuthor).not.toHaveBeenCalled();
  });
});
