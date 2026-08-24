# SmartChef product overview

SmartChef is a B2B-style recipe catalog web app with a React front end and Express/Prisma API.

## Core flows

- Browse and text-search recipes on `/recipes`.
- Match recipes by pantry ingredients on `/search`.
- Ask the grounded assistant on `/search` (OpenAI gpt-4o-mini with tool calling when `ASSISTANT_MODE=openai`).
- Optional Spoonacular enrichment for external recipe ideas and nutrition hints.

## AI features

- **Chatbot / assistant**: POST `/api/assistant/ask` with catalog-bound tools.
- **AI search**: Natural-language questions mapped to `search_recipes_by_text` or `match_recipes_by_ingredients`.
- **Recommendations**: Similar recipes by shared ingredients on recipe detail pages.
- **FAQ bot**: `search_faq` tool reads `docs/faq.json`.
- **Document chat**: `search_product_docs` tool searches this folder and `AI-WORKFLOW.md`.

## Quality

- Vitest on API tools and key React components.
- Accessibility: skip link, labels, focusable nav, audit screenshots under `accessibility_reports/`.
- Cross-browser checks: Chrome, Safari, Firefox on Windows and macOS.
