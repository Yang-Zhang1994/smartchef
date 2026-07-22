import { useState } from "react";
import { Link } from "react-router-dom";
import { askRecipeAssistant } from "../api.js";

/**
 * Natural-language pantry / dish questions via LLM tool calling
 * (search_recipes_by_text + match_recipes_by_ingredients).
 */
export default function RecipeAssistantAsk() {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  async function onSubmit(e) {
    e.preventDefault();
    const text = message.trim();
    if (!text) {
      setError("Enter a question first.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await askRecipeAssistant(text);
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err.message || "Assistant request failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card card--section">
      <h2 className="section-heading">Ask SmartChef (LLM + tools)</h2>
      <p className="page-lead page-lead--flush">
        Ask in plain language (e.g. &quot;egg and rice&quot; or &quot;pasta dishes&quot;). The model may call
        catalog tools; answers cite recipes from this app&apos;s database.
      </p>
      <form onSubmit={onSubmit} className="stack-form">
        <label className="field">
          <span className="field__label">Your question</span>
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="What can I cook with egg and rice?"
            disabled={loading}
            autoComplete="off"
          />
        </label>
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
          {result.mode ? (
            <p className="text-muted">
              Mode: <code className="code-inline">{result.mode}</code>
              {Array.isArray(result.toolCalls) && result.toolCalls.length > 0
                ? ` · tools: ${result.toolCalls.map((t) => t.name).join(", ")}`
                : null}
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
    </section>
  );
}
