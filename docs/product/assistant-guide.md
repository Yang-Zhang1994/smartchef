# Assistant and prompt guide (product docs)

## When to use the assistant

Use the Search page assistant for:

- Pantry questions: "What can I cook with egg and rice?"
- Dish intent: "quick pasta dinner", "vegetarian soup"
- Product help: "How does AI search work?" (FAQ/doc tools)

## Grounding rules

1. Never treat model text as fact until tools return data.
2. Cite recipe titles and ids from tool results.
3. For FAQ or docs, quote short excerpts from retrieved chunks.
4. If tools return empty results, say so—do not fabricate recipes.

## Tool permissions (RBAC)

The caller's role comes from the login cookie, never from model arguments.

| Tool | Guest | User | Admin |
|---|---|---|---|
| search_recipes_by_text, match_recipes_by_ingredients, recommend_similar_recipes | yes | yes | yes |
| search_faq, search_product_docs | yes | yes | yes |
| list_my_recipes (own recipes only) | no | yes | yes |

1. The model is only offered the tools its caller's role allows.
2. If the model still calls a tool outside that role, the executor refuses it before touching the database.
3. `list_my_recipes` always uses the session user id; a `userId` in the model's arguments is ignored.

## Prompt iteration (examples)

| User intent | Tool chosen | Notes |
|---|---|---|
| Lists ingredients | match_recipes_by_ingredients | Normalize plural nouns |
| Dish/cuisine keyword | search_recipes_by_text | Keep query short |
| "How do I…" product question | search_faq or search_product_docs | Prefer FAQ first |

See repository root `prompts.md` for system prompts and failure examples.
