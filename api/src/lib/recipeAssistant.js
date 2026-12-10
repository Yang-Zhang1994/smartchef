/**
 * LLM + tool-calling loop for recipe Q&A.
 * `chat` is injectable (OpenAI HTTP client or a Vitest mock).
 */

import { executeRecipeTool, normalizeRole, toolsForRole } from "./recipeTools.js";

const SYSTEM_PROMPT = `You are SmartChef's cooking and product assistant.
Answer only from tool results: catalog recipes, FAQ entries, or product documentation chunks.
For recipe questions use search_recipes_by_text or match_recipes_by_ingredients.
For how-to/product questions use search_faq or search_product_docs.
For "similar recipes" requests use recommend_similar_recipes when a recipe id is known.
For "my recipes" requests use list_my_recipes if it is available; if it is not, tell the user to log in.
If tools return no data, say so clearly and suggest refining ingredients, search terms, or FAQ wording.
Keep answers short. Cite recipe titles and ids from tool results.
Never invent recipes, FAQ answers, or documentation that were not returned by tools.
Do not ask follow-up questions. Point users to listed recipes or doc excerpts instead.`;

/**
 * @param {{
 *   message: string,
 *   chat: (messages: object[], tools: object[]) => Promise<object>,
 *   toolDeps: object,
 *   caller?: { role?: string, userId?: number | null },
 *   maxRounds?: number,
 * }} opts
 */
export async function runRecipeAssistant({
  message,
  chat,
  toolDeps,
  caller = {},
  maxRounds = 3,
}) {
  const trimmed = typeof message === "string" ? message.trim() : "";
  if (!trimmed) {
    const err = new Error("message is required");
    err.code = "BAD_REQUEST";
    throw err;
  }

  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: trimmed },
  ];

  const toolCallsLog = [];
  const sources = [];
  const identity = { role: normalizeRole(caller.role), userId: caller.userId ?? null };
  const tools = toolsForRole(identity.role);

  for (let round = 0; round < maxRounds; round += 1) {
    const completion = await chat(messages, tools);
    const choice = completion?.choices?.[0]?.message;
    if (!choice) {
      const err = new Error("Empty model response");
      err.code = "LLM_ERROR";
      throw err;
    }

    const calls = Array.isArray(choice.tool_calls) ? choice.tool_calls : [];
    if (calls.length === 0) {
      const answer =
        typeof choice.content === "string" && choice.content.trim()
          ? choice.content.trim()
          : "I could not produce an answer.";
      return { answer, toolCalls: toolCallsLog, sources: dedupeSources(sources) };
    }

    messages.push({
      role: "assistant",
      content: choice.content ?? null,
      tool_calls: calls,
    });

    for (const call of calls) {
      const name = call?.function?.name || "";
      const rawArgs = call?.function?.arguments;
      const toolResult = await executeRecipeTool(name, rawArgs, toolDeps, identity);
      toolCallsLog.push({
        id: call.id,
        name,
        arguments: rawArgs,
        result: toolResult,
      });
      if (Array.isArray(toolResult.recipes)) {
        for (const r of toolResult.recipes) {
          if (r?.id != null) sources.push(r);
        }
      }
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(toolResult),
      });
    }
  }

  return {
    answer:
      "I hit the tool-call round limit before a final answer. Try a shorter question.",
    toolCalls: toolCallsLog,
    sources: dedupeSources(sources),
  };
}

function dedupeSources(recipes) {
  const seen = new Set();
  const out = [];
  for (const r of recipes) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    out.push(r);
  }
  return out;
}

/** OpenAI Chat Completions (tool calling) via fetch — no SDK required. */
export function createOpenAIChat({ apiKey, model = "gpt-4o-mini", fetchImpl = fetch }) {
  return async function chat(messages, tools) {
    const res = await fetchImpl("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages,
        tools,
        tool_choice: "auto",
        temperature: 0.2,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data?.error?.message || `OpenAI HTTP ${res.status}`);
      err.code = "LLM_ERROR";
      err.status = res.status;
      throw err;
    }
    return data;
  };
}

/**
 * Deterministic mock chat for local/CI without an API key.
 * Round 0: call match_recipes_by_ingredients if the message looks like a pantry list,
 * otherwise search_recipes_by_text. Round 1+: final text from tool JSON.
 */
export function createMockChat() {
  let round = 0;
  return async function chat(messages) {
    round += 1;
    if (round === 1) {
      const user = [...messages].reverse().find((m) => m.role === "user");
      const text = String(user?.content || "");
      const pantryLike = /egg|rice|garlic|soy|chicken|tomato|onion|flour|milk/i.test(
        text
      );
      const faqLike = /how do|how does|account|privacy|faq|assistant work|sign in|login/i.test(
        text
      );
      const docLike = /workflow|documentation|deploy|openai|tool calling|grounded/i.test(
        text
      );
      if (/\bmy recipes?\b/i.test(text)) {
        return {
          choices: [
            {
              message: {
                role: "assistant",
                content: null,
                tool_calls: [
                  {
                    id: "call_mock_mine",
                    type: "function",
                    function: {
                      name: "list_my_recipes",
                      arguments: JSON.stringify({ limit: 5 }),
                    },
                  },
                ],
              },
            },
          ],
        };
      }
      if (faqLike) {
        return {
          choices: [
            {
              message: {
                role: "assistant",
                content: null,
                tool_calls: [
                  {
                    id: "call_mock_faq",
                    type: "function",
                    function: {
                      name: "search_faq",
                      arguments: JSON.stringify({ query: text.slice(0, 120), limit: 3 }),
                    },
                  },
                ],
              },
            },
          ],
        };
      }
      if (docLike) {
        return {
          choices: [
            {
              message: {
                role: "assistant",
                content: null,
                tool_calls: [
                  {
                    id: "call_mock_docs",
                    type: "function",
                    function: {
                      name: "search_product_docs",
                      arguments: JSON.stringify({ query: text.slice(0, 120), limit: 3 }),
                    },
                  },
                ],
              },
            },
          ],
        };
      }
      if (pantryLike) {
        const names = text
          .split(/[^a-zA-Z]+/)
          .map((w) => w.trim().toLowerCase())
          .filter((w) =>
            ["egg", "eggs", "rice", "garlic", "soy", "chicken", "tomato", "onion", "flour", "milk"].includes(
              w
            )
          )
          .map((w) => (w === "eggs" ? "egg" : w));
        const unique = [...new Set(names.length ? names : ["egg", "rice"])];
        return {
          choices: [
            {
              message: {
                role: "assistant",
                content: null,
                tool_calls: [
                  {
                    id: "call_mock_match",
                    type: "function",
                    function: {
                      name: "match_recipes_by_ingredients",
                      arguments: JSON.stringify({ names: unique, limit: 5 }),
                    },
                  },
                ],
              },
            },
          ],
        };
      }
      return {
        choices: [
          {
            message: {
              role: "assistant",
              content: null,
              tool_calls: [
                {
                  id: "call_mock_search",
                  type: "function",
                  function: {
                    name: "search_recipes_by_text",
                    arguments: JSON.stringify({ query: text.slice(0, 80) || "recipe", limit: 5 }),
                  },
                },
              ],
            },
          },
        ],
      };
    }

    const toolMsg = [...messages].reverse().find((m) => m.role === "tool");
    let summary = "No recipes found in the catalog for that request.";
    try {
      const parsed = JSON.parse(toolMsg?.content || "{}");
      const recipes = Array.isArray(parsed.recipes) ? parsed.recipes : [];
      if (recipes.length > 0) {
        summary =
          "Based on SmartChef data, try: " +
          recipes.map((r) => `${r.title} (#${r.id})`).join("; ") +
          ".";
      } else if (Array.isArray(parsed.faq) && parsed.faq.length > 0) {
        summary = parsed.faq.map((f) => `${f.question} — ${f.answer}`).join(" ");
      } else if (Array.isArray(parsed.docs) && parsed.docs.length > 0) {
        summary =
          "From product docs (" +
          parsed.docs[0].source +
          "): " +
          String(parsed.docs[0].excerpt).slice(0, 280) +
          "…";
      } else if (parsed.error) {
        summary = `Could not search: ${parsed.error}`;
      }
    } catch {
      /* keep default */
    }
    return {
      choices: [{ message: { role: "assistant", content: summary } }],
    };
  };
}
