import { useState } from "react";
import { askRecipeAssistant } from "../api.js";
import { trackEvent } from "../lib/analytics.js";

/**
 * Document + FAQ chatbot (same grounded assistant; FAQ/doc tools selected by the model).
 */
export default function ProductDocChat() {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  async function onSubmit(e) {
    e.preventDefault();
    const text = message.trim();
    if (!text) {
      setError("Enter a product or FAQ question.");
      return;
    }
    setLoading(true);
    setError(null);
    trackEvent("doc_chat_ask", { length: text.length });
    try {
      const data = await askRecipeAssistant(text);
      setResult(data);
      trackEvent("doc_chat_success", {
        toolCount: Array.isArray(data.toolCalls) ? data.toolCalls.length : 0,
      });
    } catch (err) {
      setResult(null);
      setError(err.message || "Document chat failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card card--section">
      <h2 className="section-heading">Product FAQ &amp; docs chatbot</h2>
      <p className="page-lead page-lead--flush">
        Ask how SmartChef works (accounts, assistant, privacy). Answers use FAQ and
        product documentation tools—not free-form invention.
      </p>
      <form onSubmit={onSubmit} className="assistant-ask-form">
        <div className="form-group">
          <label htmlFor="doc-chat-question">Product question</label>
          <input
            id="doc-chat-question"
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="How does AI search work?"
            disabled={loading}
            autoComplete="off"
          />
        </div>
        <div className="cta-row">
          <button type="submit" className="btn" disabled={loading}>
            {loading ? "Searching docs…" : "Ask docs"}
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
          <p className="text-muted">
            Mode: <code className="code-inline">{result.mode || "—"}</code>
          </p>
        </div>
      ) : null}
    </section>
  );
}
