# SmartChef AI workflow

## Modes

| Mode | Env | Use |
|---|---|---|
| Mock | `ASSISTANT_MODE=mock` (default without key) | CI, local UI, Vitest |
| OpenAI | `ASSISTANT_MODE=openai` + `OPENAI_API_KEY` | Production assistant on Render |

Optional: `OPENAI_MODEL=gpt-4o-mini`

## Request flow

1. User submits question in `RecipeAssistantAsk` (Search page) or FAQ/doc phrasing.
2. Client `POST /api/assistant/ask` with `{ message }`.
3. `runRecipeAssistant` loops OpenAI chat completions with tools (max 3 rounds).
4. Tools hit Prisma catalog, `docs/faq.json`, or `docs/product/*.md` chunks.
5. Response: `{ answer, sources, toolCalls, mode }`.

## When to use Cursor vs when not to

**Use Cursor / Copilot / ChatGPT to:**

- Draft React components, Express routes, Vitest cases.
- Refactor CSS and accessibility labels.
- Explore prompt wording (then copy vetted text into `prompts.md`).

**Do not blindly ship AI output for:**

- Auth, payment, or security-sensitive paths without manual review.
- User-facing nutrition/medical claims (Spoonacular UI already disclaims medical advice).
- Anything that bypasses tool grounding for catalog answers.

## Testing without an API key

```bash
cd api && ASSISTANT_MODE=mock npm test
cd client && npm test
```

Mock chat routes pantry → match tool, FAQ keywords → `search_faq`, doc keywords → `search_product_docs`.

## Adding a new tool

1. Add definition + executor in `api/src/lib/recipeTools.js`.
2. Extend mock routing in `createMockChat()` if needed.
3. Add Vitest coverage in `recipeTools.test.js` / `recipeAssistant.test.js`.
4. Document in `prompts.md`.

## Deployment notes

- OpenAI key lives on **Render API** env only (never Vercel client).
- Client uses `VITE_API_BASE_URL` for API calls.
- Document AI workflows in PR descriptions for team review.
