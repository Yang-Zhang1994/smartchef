import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createRecipe, fetchIngredients } from "../api.js";
import RecipeIngredientsEditor, { buildIngredientsPayload } from "../components/RecipeIngredientsEditor.jsx";

function buildRecipeFieldErrors(title, instructions) {
  const next = {};
  const t = title.trim();
  const ins = instructions.trim();
  if (!t) next.title = "Title is required";
  if (!ins) next.instructions = "Instructions are required";
  return next;
}

export default function RecipeNewPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [lines, setLines] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [catalogError, setCatalogError] = useState(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [touched, setTouched] = useState({ title: false, instructions: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const data = await fetchIngredients({ limit: 500, offset: 0 });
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
    const full = buildRecipeFieldErrors(title, instructions);
    const next = {};
    for (const key of ["title", "instructions"]) {
      if (touched[key] || submitAttempted) {
        if (full[key]) next[key] = full[key];
      }
    }
    setFieldErrors(next);
  }, [title, instructions, touched.title, touched.instructions, submitAttempted]);

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError("");
    setSubmitAttempted(true);
    const blocking = buildRecipeFieldErrors(title, instructions);
    if (Object.keys(blocking).length > 0) return;
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        instructions: instructions.trim(),
      };
      const ing = buildIngredientsPayload(lines);
      if (ing.length) payload.ingredients = ing;
      const data = await createRecipe(payload);
      const id = data?.recipe?.id;
      if (id) navigate(`/recipes/${id}`, { replace: true });
      else navigate("/recipes");
    } catch (err) {
      if (err.status === 401) {
        setServerError("You must be logged in to add a recipe. Log in and try again.");
      } else if (err.details?.length) {
        setServerError(err.details.map((d) => d.message).join(" "));
      } else {
        setServerError(err.message || "Could not save recipe");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card">
      <h1 className="page-title">Add a recipe</h1>
      <p className="page-lead">
        Signed-in users can post a new recipe with optional ingredient lines. Amounts are free text (cups,
        grams, pieces).
      </p>
      {catalogLoading ? (
        <div className="state-block block-mb">
          <div className="spinner" aria-hidden />
          <p>Loading ingredient list…</p>
        </div>
      ) : null}
      {catalogError ? (
        <div className="state-block block-mb">
          <div className="alert alert-error" role="alert">
            {catalogError}
          </div>
          <button type="button" className="btn" onClick={() => void loadCatalog()}>
            Try again
          </button>
        </div>
      ) : null}
      {serverError ? <div className="alert alert-error">{serverError}</div> : null}
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label htmlFor="recipe-title">Title</label>
          <input
            id="recipe-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setTouched((t) => ({ ...t, title: true }));
            }}
            aria-invalid={Boolean(fieldErrors.title)}
            aria-describedby={fieldErrors.title ? "recipe-title-err" : undefined}
          />
          {fieldErrors.title ? (
            <div id="recipe-title-err" className="form-error">
              {fieldErrors.title}
            </div>
          ) : null}
        </div>
        <div className="form-group">
          <label htmlFor="recipe-instructions">Instructions</label>
          <textarea
            id="recipe-instructions"
            value={instructions}
            onChange={(e) => {
              setInstructions(e.target.value);
              setTouched((t) => ({ ...t, instructions: true }));
            }}
            aria-invalid={Boolean(fieldErrors.instructions)}
            aria-describedby={
              fieldErrors.instructions ? "recipe-instructions-err" : undefined
            }
          />
          {fieldErrors.instructions ? (
            <div id="recipe-instructions-err" className="form-error">
              {fieldErrors.instructions}
            </div>
          ) : null}
        </div>
        <RecipeIngredientsEditor
          catalog={catalog}
          lines={lines}
          onChange={setLines}
          disabled={submitting || catalogLoading}
        />
        <div className="cta-row">
          <button type="submit" className="btn" disabled={submitting || catalogLoading}>
            {submitting ? "Saving…" : "Save recipe"}
          </button>
          <Link to="/recipes" className="btn btn-secondary">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
