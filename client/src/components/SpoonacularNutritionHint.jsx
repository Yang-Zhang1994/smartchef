import { useEffect, useState } from "react";
import { spoonacularNutritionHint } from "../api.js";

function fmt(n) {
  if (!n || n.amount == null) return "—";
  const amt = Math.round(Number(n.amount) * 10) / 10;
  return `${amt} ${n.unit || ""}`.trim();
}

export default function SpoonacularNutritionHint({ title }) {
  const [loading, setLoading] = useState(true);
  const [match, setMatch] = useState(null);
  const [error, setError] = useState(null);
  const [missingKey, setMissingKey] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!title?.trim()) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      setMissingKey(false);
      try {
        const data = await spoonacularNutritionHint(title);
        if (cancelled) return;
        setMatch(data.match ?? null);
      } catch (e) {
        if (cancelled) return;
        if (e.status === 503 && e.body?.code === "MISSING_KEY") {
          setMissingKey(true);
          setError(null);
        } else {
          setError(e.message || "Could not load external hint");
        }
        setMatch(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [title, retryKey]);

  function retry() {
    setRetryKey((k) => k + 1);
  }

  if (loading) {
    return (
      <section className="card nutrition-hint" aria-busy="true">
        <h2 className="section-heading">External nutrition hint (Spoonacular)</h2>
        <div className="state-block">
          <div className="spinner" aria-hidden />
          <p className="text-muted">Loading comparable dish…</p>
        </div>
      </section>
    );
  }

  if (missingKey) {
    return (
      <section className="card nutrition-hint">
        <h2 className="section-heading">External nutrition hint (Spoonacular)</h2>
        <p className="text-muted">
          Optional: set <code className="code-inline">SPOONACULAR_API_KEY</code> on the API server to show a
          nutrition comparison from Spoonacular for similarly named dishes.
        </p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="card nutrition-hint">
        <h2 className="section-heading">External nutrition hint (Spoonacular)</h2>
        <div className="state-block">
          <p className="form-error" role="alert">
            {error}
          </p>
          <button type="button" className="btn btn-secondary" onClick={retry}>
            Try again
          </button>
        </div>
      </section>
    );
  }

  if (!match) {
    return (
      <section className="card nutrition-hint">
        <h2 className="section-heading">External nutrition hint (Spoonacular)</h2>
        <p className="text-muted">
          No close match found in Spoonacular for this title. Values below are illustrative only, not medical
          advice.
        </p>
      </section>
    );
  }

  const n = match.nutrition;

  return (
    <section className="card nutrition-hint">
      <h2 className="section-heading">External nutrition hint (Spoonacular)</h2>
      <p className="text-muted nutrition-hint__intro">
        Best title match: <strong>{match.title}</strong>. Estimates from Spoonacular; not a substitute for your
        exact portions.
      </p>
      {n ? (
        <ul className="nutrient-inline-list">
          <li>Calories: {fmt(n.calories)}</li>
          <li>Protein: {fmt(n.protein)}</li>
          <li>Fat: {fmt(n.fat)}</li>
          <li>Carbohydrates: {fmt(n.carbohydrates)}</li>
        </ul>
      ) : (
        <p className="text-muted">No nutrition breakdown returned for this match.</p>
      )}
      {match.sourceUrl ? (
        <p className="source-line">
          <a href={match.sourceUrl} target="_blank" rel="noopener noreferrer">
            View reference on Spoonacular / source site
          </a>
        </p>
      ) : null}
    </section>
  );
}
