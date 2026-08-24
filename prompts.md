# SmartChef prompts

Version: 2026-04-01

## Assistant system prompt (production)

Location: `api/src/lib/recipeAssistant.js` — `SYSTEM_PROMPT`

**Purpose:** Ground all answers in tool results (catalog, FAQ, product docs).

**Constraints:**

- Never invent recipes, FAQ, or documentation.
- Prefer `search_faq` / `search_product_docs` for product questions.
- Prefer `match_recipes_by_ingredients` for pantry lists; `search_recipes_by_text` for dish keywords.
- Short answers; cite titles/ids or FAQ questions.

## Tool descriptions

Mirrors `RECIPE_TOOL_DEFINITIONS` in `api/src/lib/recipeTools.js`:

| Tool | When to use |
|---|---|
| `search_recipes_by_text` | Dish/cuisine keyword search |
| `match_recipes_by_ingredients` | Pantry AND-match |
| `search_faq` | Account, assistant, privacy, search help |
| `search_product_docs` | Workflows, deployment, grounding policy |
| `recommend_similar_recipes` | “Similar to recipe #id” |

## Prompt engineering failures (fixed)

| Failure | Change |
|---|---|
| Model invented a recipe title | Added “Never invent recipes” + tool-only policy |
| Model asked follow-up questions | Removed; point to recipe links instead |
| Product “how do I…” answered from memory | Added FAQ/doc tools + mock routing for FAQ/doc keywords |
| Over-long answers | System prompt: “Keep answers short” |

## OpenAI request settings

- Model: `OPENAI_MODEL` (default `gpt-4o-mini`)
- `temperature: 0.2`, `tool_choice: auto`, max 3 tool rounds
- Offline: `ASSISTANT_MODE=mock` (deterministic tool routing)

## Editor prompts (Cursor / Copilot / ChatGPT)

When scaffolding UI or tests:

1. State file path and acceptance criteria.
2. Require Vitest/Playwright updates for changed contracts.
3. Review generated code manually before merge (see `AI-WORKFLOW.md`).
