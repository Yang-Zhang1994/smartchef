import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { askRecipeAssistant } from "../api.js";
import { trackEvent } from "../lib/analytics.js";
import { useAuth } from "../context/AuthContext.jsx";
import RecipeCapture from "./RecipeCapture.jsx";

// Capture is local-only until it's deliberately enabled for a deploy (needs the API's CAPTURE_ENABLED too).
const CAPTURE_ON = () => Boolean(import.meta.env.DEV) || import.meta.env.VITE_CAPTURE_ENABLED === "true";

const TOOL_LABELS = {
  search_recipes_by_text: "AI search by dish keyword",
  match_recipes_by_ingredients: "AI search by pantry ingredients",
  search_faq: "FAQ chatbot lookup",
  search_product_docs: "Product documentation search",
  recommend_similar_recipes: "Personalized similar recipes",
};

/**
 * Natural-language pantry / dish questions via LLM tool calling
 * (search_recipes_by_text + match_recipes_by_ingredients).
 */
export default function RecipeAssistantAsk({ seedMessage = "" }) {
  const { user } = useAuth();
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (seedMessage) setMessage(seedMessage);
  }, [seedMessage]);

  async function onSubmit(e) {
    e.preventDefault();
    const text = message.trim();
    if (!text) {
      setError("Enter a question first.");
      return;
    }
    setLoading(true);
    setError(null);
    trackEvent("assistant_ask", { length: text.length });
    try {
      const data = await askRecipeAssistant(text);
      setResult(data);
      trackEvent("assistant_tool_call", {
        count: Array.isArray(data.toolCalls) ? data.toolCalls.length : 0,
        mode: data.mode || "unknown",
      });
    } catch (err) {
      setResult(null);
      setError(err.message || "Assistant request failed");
    } finally {
      setLoading(false);
    }
  }

  const toolSummary =
    Array.isArray(result?.toolCalls) && result.toolCalls.length > 0
      ? result.toolCalls.map((t) => TOOL_LABELS[t.name] || t.name)
      : [];

  return (
    <section className="card card--section">
      <h2 className="section-heading">Ask SmartChef (LLM + tools)</h2>
      <p className="page-lead page-lead--flush">
        Ask in plain language (e.g. &quot;egg and rice&quot; or &quot;pasta dishes&quot;). Answers cite
        recipes from this app&apos;s database—open a link below for full steps.
      </p>
      <form onSubmit={onSubmit} className="assistant-ask-form">
        <div className="form-group">
          <label htmlFor="assistant-question">Your question</label>
          <input
            id="assistant-question"
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="What can I cook with egg and rice?"
            disabled={loading}
            autoComplete="off"
          />
        </div>
        <div className="cta-row">
          <button type="submit" className="btn" disabled={loading}>
            {loading ? "Thinking…" : "Ask"}
          </button>
        </div>
      </form>
      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}
      {result ? (
        <div className="assistant-result">
          <p>{result.answer}</p>
          <p className="text-muted assistant-result__hint">
            Want more detail? Open a recipe below, or type another question above and
            Ask again.
          </p>
          {toolSummary.length > 0 ? (
            <details className="assistant-tools">
              <summary>How this answer was grounded</summary>
              <p className="text-muted">
                The model called catalog tools (not free invention). Mode:{" "}
                <code className="code-inline">{result.mode || "—"}</code>
              </p>
              <ul>
                {toolSummary.map((label) => (
                  <li key={label}>{label}</li>
                ))}
              </ul>
            </details>
          ) : result.mode ? (
            <p className="text-muted">
              Mode: <code className="code-inline">{result.mode}</code>
            </p>
          ) : null}
          {Array.isArray(result.sources) && result.sources.length > 0 ? (
            <ul className="recipe-list">
              {result.sources.map((r) => (
                <li key={r.id}>
                  <Link className="recipe-title-link" to={`/recipes/${r.id}`}>
                    {r.title}
                  </Link>
                  <span className="recipe-meta"> #{r.id}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {!CAPTURE_ON() ? null : user ? (
        <RecipeCapture />
      ) : (
        <p className="text-muted capture__divider">
          <Link to="/login">Log in</Link> to add a recipe from a photo or PDF.
        </p>
      )}
    </section>
  );
}
