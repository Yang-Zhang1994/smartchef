import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  fetchIngredients,
  fetchRecipesMatch,
  spoonacularByIngredients,
  spoonacularRecipeSummary,
} from "../api.js";
import RecipeAssistantAsk from "../components/RecipeAssistantAsk.jsx";
import SearchIntentPrompts from "../components/SearchIntentPrompts.jsx";
import ProductDocChat from "../components/ProductDocChat.jsx";
import { trackEvent } from "../lib/analytics.js";

function formatNutrient(n) {
  if (!n || n.amount == null) return "—";
  const amt = Math.round(Number(n.amount) * 10) / 10;
  return `${amt} ${n.unit || ""}`.trim();
}

export default function SearchPage() {
  const [catalog, setCatalog] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(null);
  const [catalogSlow, setCatalogSlow] = useState(false);
  const [selected, setSelected] = useState(() => new Set());

  const [localItems, setLocalItems] = useState([]);
  const [localTotal, setLocalTotal] = useState(0);
  const [localLoading, setLocalLoading] = useState(false);
  const [localError, setLocalError] = useState(null);
  /** Set after a SmartChef search finishes; must match current selection to show “no matches”. */
  const [localResultsForKey, setLocalResultsForKey] = useState(null);

  const [extItems, setExtItems] = useState([]);
  const [extLoading, setExtLoading] = useState(false);
  const [extError, setExtError] = useState(null);
  /** Query string used for the last completed Spoonacular request (for empty-state gating). */
  const [extResultsForQuery, setExtResultsForQuery] = useState(null);

  const [summaryById, setSummaryById] = useState({});
  const [summaryLoadingId, setSummaryLoadingId] = useState(null);
  const [assistantSeed, setAssistantSeed] = useState("");

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const data = await fetchIngredients({ limit: 300, offset: 0 });
      setCatalog(data.items ?? []);
    } catch (e) {
      setCatalogError(e.message || "Could not load ingredients");
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    setCatalogSlow(catalogLoading);
  }, [catalogLoading]);

  const selectedList = useMemo(
    () => catalog.filter((ing) => selected.has(ing.id)),
    [catalog, selected]
  );

  const ingredientNamesCsv = useMemo(
    () =>
      selectedList
        .map((i) => i.name.trim())
        .filter(Boolean)
        .join(","),
    [selectedList]
  );

  const selectedIds = useMemo(() => [...selected], [selected]);
  const ingredientIdsKey = useMemo(
    () => [...selected].sort((a, b) => a - b).join(","),
    [selected]
  );

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const searchLocal = useCallback(async () => {
    if (selectedIds.length === 0) {
      setLocalError("Select at least one ingredient from your pantry.");
      return;
    }
    const searchedKey = [...selectedIds].sort((a, b) => a - b).join(",");
    setLocalLoading(true);
    setLocalError(null);
    try {
      const data = await fetchRecipesMatch({ ingredientIds: selectedIds, limit: 20, offset: 0 });
      setLocalItems(data.items ?? []);
      setLocalTotal(data.total ?? 0);
    } catch (e) {
      setLocalError(e.message || "Local search failed");
      setLocalItems([]);
      setLocalTotal(0);
    } finally {
      setLocalLoading(false);
      setLocalResultsForKey(searchedKey);
    }
  }, [selectedIds]);

  const searchSpoonacular = useCallback(async () => {
    if (!ingredientNamesCsv) {
      setExtError("Select at least one ingredient.");
      return;
    }
    const searchedQuery = ingredientNamesCsv;
    setExtLoading(true);
    setExtError(null);
    try {
      const data = await spoonacularByIngredients(ingredientNamesCsv, 12);
      setExtItems(data.items ?? []);
    } catch (e) {
      setExtItems([]);
      if (e.status === 503 && e.body?.code === "MISSING_KEY") {
        setExtError("Add SPOONACULAR_API_KEY to the API .env file to enable global search.");
      } else {
        setExtError(e.message || "Spoonacular search failed");
      }
    } finally {
      setExtLoading(false);
      setExtResultsForQuery(searchedQuery);
    }
  }, [ingredientNamesCsv]);

  async function loadSummary(spoonacularId) {
    setSummaryLoadingId(spoonacularId);
    try {
      const data = await spoonacularRecipeSummary(spoonacularId);
      setSummaryById((prev) => ({ ...prev, [spoonacularId]: data }));
    } catch (e) {
      setSummaryById((prev) => ({
        ...prev,
        [spoonacularId]: { error: e.message || "Could not load nutrition" },
      }));
    } finally {
      setSummaryLoadingId(null);
    }
  }

  return (
    <div>
      <h1 className="page-title">Search by ingredients</h1>
      <p className="page-lead">
        Choose what you have at home. We first search <strong>SmartChef</strong> (your database). If you need
        more ideas, <strong>Spoonacular</strong> (external API) suggests global recipes and optional nutrition
        per dish.
      </p>

      <section className="card card--section">
        <h2 className="section-heading">Your pantry (local list)</h2>
        {catalogLoading ? (
          <div className="state-block">
            <div className="spinner" aria-hidden />
            <p>Loading ingredients…</p>
            {catalogSlow ? (
              <p className="page-lead" role="status">
                Please wait about 1 minute. The free-tier demo API sleeps after inactivity, so the
                first request must wake the server and reconnect to the database.
              </p>
            ) : null}
          </div>
        ) : null}
        {catalogError ? (
          <div className="state-block">
            <div className="alert alert-error" role="alert">
              {catalogError}
            </div>
            <button type="button" className="btn" onClick={() => void loadCatalog()}>
              Try again
            </button>
          </div>
        ) : null}
        {!catalogLoading && !catalogError && !catalog.length ? (
          <p className="text-muted">
            No ingredients in the database yet. An admin can add them via the API.
          </p>
        ) : null}
        {!catalogLoading && catalog.length > 0 ? (
          <ul className="ingredient-check-list">
            {catalog.map((ing) => (
              <li key={ing.id}>
                <label className="ingredient-check-label">
                  <input
                    type="checkbox"
                    checked={selected.has(ing.id)}
                    onChange={() => toggle(ing.id)}
                  />
                  {ing.name}
                </label>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="cta-row cta-row--after-card">
          <button type="button" className="btn" disabled={localLoading} onClick={searchLocal}>
            {localLoading ? "Searching…" : "Search SmartChef"}
          </button>
          <button type="button" className="btn btn-secondary" disabled={extLoading} onClick={searchSpoonacular}>
            {extLoading ? "Searching…" : "Search Spoonacular (global)"}
          </button>
        </div>
      </section>

      <SearchIntentPrompts
        onSelect={(msg, kind) => {
          setAssistantSeed(msg);
          trackEvent("intent_prompt_click", { kind });
        }}
      />
      <RecipeAssistantAsk seedMessage={assistantSeed} />
      <ProductDocChat />

      <section className="card card--section">
        <h2 className="section-heading">SmartChef matches</h2>
        <p className="page-lead page-lead--flush">
          Recipes that include <strong>all</strong> selected ingredients.
        </p>
        {localError ? (
          <div className="state-block">
            <div className="alert alert-error" role="alert">
              {localError}
            </div>
            <button type="button" className="btn btn-secondary" disabled={localLoading} onClick={() => void searchLocal()}>
              Try again
            </button>
          </div>
        ) : null}
        {localLoading ? (
          <div className="state-block">
            <div className="spinner" aria-hidden />
            <p>Searching SmartChef…</p>
          </div>
        ) : null}
        {!localLoading &&
        !localError &&
        localItems.length === 0 &&
        localResultsForKey !== null &&
        localResultsForKey === ingredientIdsKey ? (
          <p className="text-muted">
            No local recipes match. Try Spoonacular below or pick different ingredients.
          </p>
        ) : null}
        {!localLoading && localItems.length > 0 ? (
          <ul className="recipe-list">
            {localItems.map((r) => (
              <li key={r.id}>
                <h3 className="recipe-item-row__title">
                  <Link className="recipe-title-link" to={`/recipes/${r.id}`}>
                    {r.title}
                  </Link>
                </h3>
                <div className="recipe-meta">By {r.author?.username ?? "Unknown"}</div>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="card">
        <h2 className="section-heading">Spoonacular (external)</h2>
        <p className="page-lead page-lead--flush">
          Uses Spoonacular&apos;s <code className="code-inline">findByIngredients</code> (read-only). Nutrition
          loads when you expand a card.
        </p>
        {extError ? (
          <div className="state-block">
            <div className="alert alert-error" role="alert">
              {extError}
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={extLoading}
              onClick={() => void searchSpoonacular()}
            >
              Try again
            </button>
          </div>
        ) : null}
        {!extLoading &&
        !extError &&
        extItems.length === 0 &&
        extResultsForQuery !== null &&
        extResultsForQuery === ingredientNamesCsv ? (
          <p className="text-muted">No Spoonacular results for this selection. Try different ingredients.</p>
        ) : null}
        {extLoading ? (
          <div className="state-block">
            <div className="spinner" aria-hidden />
            <p>Querying Spoonacular…</p>
          </div>
        ) : null}
        {!extLoading && extItems.length > 0 ? (
          <ul className="recipe-list">
            {extItems.map((r) => {
              const sum = summaryById[r.id];
              return (
                <li key={r.id}>
                  <div className="external-result">
                    {r.image ? (
                      <img
                        className="external-result__thumb"
                        src={r.image}
                        alt=""
                        width={96}
                        height={96}
                      />
                    ) : null}
                    <div className="external-result__body">
                      <h3 className="external-result__title">{r.title}</h3>
                      <div className="recipe-meta">
                        Uses {r.usedIngredientCount ?? "—"} of your picks · likes {r.likes ?? "—"}
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn--sm"
                        disabled={summaryLoadingId === r.id}
                        onClick={() => loadSummary(r.id)}
                      >
                        {summaryLoadingId === r.id
                          ? "Loading…"
                          : sum
                            ? "Refresh nutrition"
                            : "Show summary & nutrition"}
                      </button>
                      {sum?.error ? (
                        <div className="external-result__error-block">
                          <p className="form-error external-result__error">{sum.error}</p>
                          <button
                            type="button"
                            className="btn btn-secondary btn--sm"
                            disabled={summaryLoadingId === r.id}
                            onClick={() => void loadSummary(r.id)}
                          >
                            Try again
                          </button>
                        </div>
                      ) : null}
                      {sum && !sum.error && sum.nutrition ? (
                        <ul className="nutrient-inline-list">
                          <li>Calories: {formatNutrient(sum.nutrition.calories)}</li>
                          <li>Protein: {formatNutrient(sum.nutrition.protein)}</li>
                          <li>Fat: {formatNutrient(sum.nutrition.fat)}</li>
                          <li>Carbs: {formatNutrient(sum.nutrition.carbohydrates)}</li>
                        </ul>
                      ) : null}
                      {sum && !sum.error && sum.summary ? (
                        <p className="external-summary-text">{sum.summary}…</p>
                      ) : null}
                      {sum?.sourceUrl ? (
                        <p className="external-result__source">
                          <a href={sum.sourceUrl} target="_blank" rel="noopener noreferrer">
                            Open original source
                          </a>
                        </p>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
