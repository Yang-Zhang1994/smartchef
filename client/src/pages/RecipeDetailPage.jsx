import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import SpoonacularNutritionHint from "../components/SpoonacularNutritionHint.jsx";
import { deleteRecipe, fetchRecipe, fetchSimilarRecipes } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { trackEvent } from "../lib/analytics.js";

export default function RecipeDetailPage() {
  const { id: idParam } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [recipe, setRecipe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [similar, setSimilar] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const id = Number.parseInt(String(idParam), 10);
    if (!Number.isFinite(id) || id < 1) {
      setError("Invalid recipe");
      setRecipe(null);
      setLoading(false);
      return;
    }
    try {
      const data = await fetchRecipe(id);
      setRecipe(data.recipe ?? null);
      trackEvent("recipe_view", { recipeId: id });
      try {
        const sim = await fetchSimilarRecipes(id, 5);
        setSimilar(sim.recipes ?? []);
        if ((sim.recipes ?? []).length > 0) {
          trackEvent("recommendation_impression", { count: sim.recipes.length });
        }
      } catch {
        setSimilar([]);
      }
    } catch (e) {
      if (e.status === 404) {
        setError("Recipe not found.");
      } else {
        setError(e.message || "Could not load recipe");
      }
      setRecipe(null);
    } finally {
      setLoading(false);
    }
  }, [idParam]);

  useEffect(() => {
    load();
  }, [load]);

  const canEdit =
    user &&
    recipe &&
    (user.id === recipe.authorId || user.role === "admin");

  async function handleDelete() {
    if (!recipe || !canEdit) return;
    if (!window.confirm(`Delete “${recipe.title}”? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      await deleteRecipe(recipe.id);
      navigate("/recipes", { replace: true });
    } catch (e) {
      setError(e.message || "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="state-block card">
        <div className="spinner" aria-hidden />
        <p>Loading recipe…</p>
      </div>
    );
  }

  if (error && !recipe) {
    return (
      <div className="state-block card">
        <p role="alert">{error}</p>
        <div className="cta-row cta-row--center cta-row--after-card">
          <button type="button" className="btn" onClick={load}>
            Try again
          </button>
          <Link to="/recipes" className="btn btn-secondary">
            Back to list
          </Link>
        </div>
      </div>
    );
  }

  if (!recipe) return null;

  return (
    <article className="card">
      <p className="recipe-meta back-line">
        <Link to="/recipes">← Recipes</Link>
      </p>
      <h1 className="page-title">{recipe.title}</h1>
      <p className="recipe-meta">
        By {recipe.author?.username ?? "Unknown"} ·{" "}
        {recipe.createdAt ? new Date(recipe.createdAt).toLocaleString() : ""}
      </p>
      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}
      {canEdit ? (
        <div className="cta-row cta-row--tight">
          <Link to={`/recipes/${recipe.id}/edit`} className="btn">
            Edit recipe
          </Link>
          <button type="button" className="btn btn-secondary" disabled={deleting} onClick={handleDelete}>
            {deleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      ) : null}
      <section className="recipe-detail-section" aria-labelledby="ing-heading">
        <h2 id="ing-heading" className="section-heading">
          Ingredients
        </h2>
        {recipe.ingredients?.length ? (
          <ul className="ingredient-amount-list">
            {recipe.ingredients.map((row) => (
              <li key={row.id}>
                <strong>{row.ingredient?.name ?? "Ingredient"}</strong>
                {row.amount ? ` — ${row.amount}` : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">No ingredients listed for this recipe.</p>
        )}
      </section>
      <section className="recipe-detail-section" aria-labelledby="steps-heading">
        <h2 id="steps-heading" className="section-heading">
          Instructions
        </h2>
        <div className="instructions-body">{recipe.instructions}</div>
      </section>
      {similar.length > 0 ? (
        <section className="recipe-detail-section" aria-labelledby="similar-heading">
          <h2 id="similar-heading" className="section-heading">
            Recommended for you (similar recipes)
          </h2>
          <ul className="recipe-list">
            {similar.map((r) => (
              <li key={r.id}>
                <Link className="recipe-title-link" to={`/recipes/${r.id}`}>
                  {r.title}
                </Link>
                <span className="recipe-meta">
                  {" "}
                  · {r.sharedIngredientCount} shared ingredients
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <SpoonacularNutritionHint title={recipe.title} />
    </article>
  );
}
