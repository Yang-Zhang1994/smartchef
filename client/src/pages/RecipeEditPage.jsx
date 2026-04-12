import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { fetchIngredients, fetchRecipe, updateRecipe } from "../api.js";
import RecipeIngredientsEditor, { buildIngredientsPayload } from "../components/RecipeIngredientsEditor.jsx";
import { useAuth } from "../context/AuthContext.jsx";

function buildRecipeFieldErrors(title, instructions) {
  const next = {};
  const t = title.trim();
  const ins = instructions.trim();
  if (!t) next.title = "Title is required";
  if (!ins) next.instructions = "Instructions are required";
  return next;
}

export default function RecipeEditPage() {
  const { id: idParam } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [lines, setLines] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [loadError, setLoadError] = useState(null);
  const [catalogError, setCatalogError] = useState(null);
  const [recipe, setRecipe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [touched, setTouched] = useState({ title: false, instructions: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const loadCatalog = useCallback(async () => {
    setCatalogError(null);
    try {
      const data = await fetchIngredients({ limit: 500, offset: 0 });
      setCatalog(data.items ?? []);
    } catch (e) {
      setCatalogError(e.message || "Could not load ingredients");
    }
  }, []);

  const loadRecipe = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const id = Number.parseInt(String(idParam), 10);
    if (!Number.isFinite(id) || id < 1) {
      setLoadError("Invalid recipe");
      setRecipe(null);
      setLoading(false);
      return;
    }
    try {
      const data = await fetchRecipe(id);
      const r = data.recipe;
      setRecipe(r ?? null);
      if (r) {
        setTitle(r.title ?? "");
        setInstructions(r.instructions ?? "");
        setLines(
          (r.ingredients ?? []).map((row) => ({
            ingredientId: row.ingredient?.id ?? row.ingredientId ?? 0,
            amount: row.amount ?? "",
          }))
        );
      }
    } catch (e) {
      if (e.status === 404) setLoadError("Recipe not found.");
      else setLoadError(e.message || "Could not load recipe");
      setRecipe(null);
    } finally {
      setLoading(false);
    }
  }, [idParam]);

  useEffect(() => {
    loadRecipe();
    loadCatalog();
  }, [loadRecipe, loadCatalog]);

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

  const canEdit =
    user &&
    recipe &&
    (user.id === recipe.authorId || user.role === "admin");

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError("");
    if (!recipe || !canEdit) return;
    setSubmitAttempted(true);
    const blocking = buildRecipeFieldErrors(title, instructions);
    if (Object.keys(blocking).length > 0) return;
    setSubmitting(true);
    try {
      const ingredients = buildIngredientsPayload(lines);
      await updateRecipe(recipe.id, {
        title: title.trim(),
        instructions: instructions.trim(),
        ingredients,
      });
      navigate(`/recipes/${recipe.id}`, { replace: true });
    } catch (err) {
      if (err.status === 401) {
        setServerError("You must be logged in.");
      } else if (err.status === 403) {
        setServerError("You are not allowed to edit this recipe.");
      } else if (err.details?.length) {
        setServerError(err.details.map((d) => d.message).join(" "));
      } else {
        setServerError(err.message || "Could not save changes");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="state-block card">
        <div className="spinner" aria-hidden />
        <p>Loading editor…</p>
      </div>
    );
  }

  if (loadError || !recipe) {
    return (
      <div className="state-block card">
        <p role="alert">{loadError || "Missing recipe"}</p>
        <div className="cta-row cta-row--after-card">
          <button type="button" className="btn" onClick={() => void loadRecipe()}>
            Try again
          </button>
          <Link to="/recipes" className="btn btn-secondary">
            Back to list
          </Link>
        </div>
      </div>
    );
  }

  if (!canEdit) {
    return (
      <div className="card">
        <h1 className="page-title">Cannot edit</h1>
        <p className="page-lead">Only the author or an admin can edit this recipe.</p>
        <Link to={`/recipes/${recipe.id}`} className="btn">
          View recipe
        </Link>
      </div>
    );
  }

  return (
    <div className="card">
      <h1 className="page-title">Edit recipe</h1>
      <p className="page-lead">
        Update the title, steps, and ingredient lines. Saving replaces all ingredient rows on the server.
      </p>
      {catalogError ? (
        <div className="state-block block-mb">
          <div className="alert alert-error" role="alert">
            {catalogError}
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => void loadCatalog()}>
            Try again
          </button>
        </div>
      ) : null}
      {serverError ? <div className="alert alert-error">{serverError}</div> : null}
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label htmlFor="edit-title">Title</label>
          <input
            id="edit-title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setTouched((t) => ({ ...t, title: true }));
            }}
            aria-invalid={Boolean(fieldErrors.title)}
            aria-describedby={fieldErrors.title ? "edit-title-err" : undefined}
          />
          {fieldErrors.title ? (
            <div id="edit-title-err" className="form-error">
              {fieldErrors.title}
            </div>
          ) : null}
        </div>
        <div className="form-group">
          <label htmlFor="edit-instructions">Instructions</label>
          <textarea
            id="edit-instructions"
            value={instructions}
            onChange={(e) => {
              setInstructions(e.target.value);
              setTouched((t) => ({ ...t, instructions: true }));
            }}
            aria-invalid={Boolean(fieldErrors.instructions)}
            aria-describedby={fieldErrors.instructions ? "edit-ins-err" : undefined}
          />
          {fieldErrors.instructions ? (
            <div id="edit-ins-err" className="form-error">
              {fieldErrors.instructions}
            </div>
          ) : null}
        </div>
        <RecipeIngredientsEditor catalog={catalog} lines={lines} onChange={setLines} disabled={submitting} />
        <div className="cta-row">
          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? "Saving…" : "Save changes"}
          </button>
          <Link to={`/recipes/${recipe.id}`} className="btn btn-secondary">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
