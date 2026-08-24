const INTENT_PROMPTS = [
  {
    label: "Pantry: egg & rice",
    message: "What can I cook with egg and rice?",
    kind: "ai_search",
  },
  {
    label: "Quick pasta",
    message: "Show me quick pasta dishes in the catalog",
    kind: "ai_search",
  },
  {
    label: "Vegetarian soup",
    message: "vegetarian soup recipes",
    kind: "ai_search",
  },
  {
    label: "FAQ: AI assistant",
    message: "How does the SmartChef AI assistant work?",
    kind: "faq",
  },
  {
    label: "Docs: grounding",
    message: "Explain grounded tool calling in SmartChef",
    kind: "doc",
  },
];

/**
 * Clickable intent chips for AI search / FAQ / document chat on Search page.
 */
export default function SearchIntentPrompts({ onSelect }) {
  return (
    <div className="intent-prompts">
      <p className="text-muted intent-prompts__lead">
        Try an intent (ingredient search, AI search, FAQ, or product docs):
      </p>
      <div className="intent-prompts__row">
        {INTENT_PROMPTS.map((item) => (
          <button
            key={item.label}
            type="button"
            className="btn btn-secondary intent-prompts__chip"
            onClick={() => onSelect(item.message, item.kind)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
