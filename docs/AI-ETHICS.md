# AI ethics and responsible use — SmartChef

## Grounding and truthfulness

- The assistant **must not be treated as a fact source** on its own.
- Catalog answers come only from tool results (`search_recipes_by_text`, `match_recipes_by_ingredients`, etc.).
- Product answers come from `search_faq` or `search_product_docs` chunks.
- **Human review:** developers validate tool wiring and UI copy before release; users should verify recipe steps in the app.

## Hallucination mitigation

- System prompt forbids inventing recipes or FAQ content.
- Tool-only responses with cited titles/ids or FAQ questions.
- Mock mode for offline testing without live model drift.

## Privacy

- Assistant messages are processed per request to generate a reply.
- Aggregate analytics events (e.g., `assistant_ask`) measure usage, not content retention for model training.
- Auth cookies are HTTP-only; do not paste secrets into assistant prompts.

## Nutrition and external APIs

- Spoonacular hints are **informational only**, not medical advice (see UI disclaimer on nutrition components).
- External links attribute Spoonacular where shown.

## Accessibility and AI UX

- Assistant form uses `<label htmlFor=…>`, `role="alert"` on errors, skip link to `#main-content`.
- AI features must remain keyboard-operable; audit screenshots in `accessibility_reports/`.

## Bias and data

- Seed catalog reflects demo recipes; suggestions may skew toward seeded cuisines.
- Recommendations use shared-ingredient overlap, not demographic profiling.

## Human judgment

Aligned with responsible hiring/recruitment practice: **technology assists development and UX; people review merges and product copy.**

See also `prompts.md` and `AI-WORKFLOW.md`.
