import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createRecipe } from "../api.js";

export default function RecipeNewPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const next = {};
    const t = title.trim();
    const ins = instructions.trim();
    if (!t) next.title = "Title is required";
    if (!ins) next.instructions = "Instructions are required";
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError("");
    if (!validate()) return;
    setSubmitting(true);
    try {
      await createRecipe({ title: title.trim(), instructions: instructions.trim() });
      navigate("/recipes");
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
        Signed-in users can post a new recipe. The server validates your input and attaches you as the
        author.
      </p>
      {serverError ? <div className="alert alert-error">{serverError}</div> : null}
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label htmlFor="recipe-title">Title</label>
          <input
            id="recipe-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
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
            onChange={(e) => setInstructions(e.target.value)}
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
        <div className="cta-row">
          <button type="submit" className="btn" disabled={submitting}>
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
