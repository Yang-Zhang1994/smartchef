import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createRecipe, uploadCapture } from "../api.js";
import { trackEvent } from "../lib/analytics.js";
import { draftToRecipePayload } from "../lib/captureDraft.js";

const SOURCE_LABELS = {
  "llm-text": "AI (text)",
  "llm-vision": "AI (photo)",
  parser: "recipe parser (offline)",
  "ocr-parser": "text recognition (offline)",
  manual: "nothing — please fill it in",
};

function newDraftId() {
  return globalThis.crypto?.randomUUID?.() ?? `d-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * "Add a recipe from a photo or PDF": upload → AI draft → edit on a card → save.
 * Signed-in users only (saving needs an author).
 */
export default function RecipeCapture() {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [phase, setPhase] = useState("idle"); // idle | uploading | reading | review | saving
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState(null); // { source, warnings, traceId }
  const [draft, setDraft] = useState(null);
  const draftIdRef = useRef(null);
  const editedRef = useRef(new Set());

  function markEdited(field) {
    if (editedRef.current.has(field)) return;
    editedRef.current.add(field);
    trackEvent("capture_field_edited", { draftId: draftIdRef.current, field });
  }

  function reset() {
    setDraft(null);
    setResult(null);
    setPhase("idle");
    setProgress(0);
    editedRef.current = new Set();
    if (inputRef.current) inputRef.current.value = "";
  }

  async function handleFile(file) {
    if (!file) return;
    reset();
    setError(null);
    draftIdRef.current = newDraftId();
    const draftId = draftIdRef.current;
    trackEvent("capture_started", { draftId });
    setPhase("uploading");
    const started = Date.now();
    try {
      const data = await uploadCapture(file, (pct) => {
        setProgress(pct);
        if (pct >= 100) setPhase("reading");
      });
      trackEvent("capture_uploaded", { draftId, type: file.type || "unknown", bytes: file.size });
      trackEvent("capture_extracted", {
        draftId,
        source: data.source,
        ms: Date.now() - started,
        traceId: data.traceId || "",
      });
      setResult({ source: data.source, warnings: data.warnings || [], traceId: data.traceId });
      setDraft({
        title: data.draft?.title || "",
        instructions: data.draft?.instructions || "",
        ingredients: (data.draft?.ingredients || []).map((l, i) => ({ ...l, key: `${i}-${l.name}` })),
      });
      setPhase("review");
    } catch (err) {
      setPhase("idle");
      setError(err.message || "Upload failed");
    }
  }

  function updateField(field, value) {
    markEdited(field);
    setDraft((d) => ({ ...d, [field]: value }));
  }

  function updateIngredient(key, patch) {
    markEdited("ingredients");
    setDraft((d) => ({
      ...d,
      ingredients: d.ingredients.map((l) => (l.key === key ? { ...l, ...patch } : l)),
    }));
  }

  function addIngredient() {
    markEdited("ingredients");
    setDraft((d) => ({
      ...d,
      ingredients: [
        ...d.ingredients,
        { key: `new-${Date.now()}-${d.ingredients.length}`, name: "", amount: "", ingredientId: null, matched: false, isNew: true },
      ],
    }));
  }

  function removeIngredient(key) {
    markEdited("ingredients");
    setDraft((d) => ({ ...d, ingredients: d.ingredients.filter((l) => l.key !== key) }));
  }

  async function onSave(e) {
    e.preventDefault();
    setError(null);
    setPhase("saving");
    try {
      const data = await createRecipe(draftToRecipePayload(draft));
      trackEvent("capture_saved", { draftId: draftIdRef.current, editedFieldCount: editedRef.current.size });
      const id = data?.recipe?.id;
      navigate(id ? `/recipes/${id}` : "/recipes");
    } catch (err) {
      setPhase("review");
      setError(err.message || "Save failed");
    }
  }

  function onDiscard() {
    trackEvent("capture_discarded", { draftId: draftIdRef.current });
    reset();
  }

  const busy = phase === "uploading" || phase === "reading" || phase === "saving";

  return (
    <div className="capture">
      <p className="capture__divider">or add a recipe from a photo or PDF</p>

      {!draft ? (
        <div
          className={`capture-drop${dragging ? " capture-drop--active" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
        >
          <label htmlFor="capture-file" className="capture-drop__label">
            Drop a file here, or <span className="capture-drop__link">choose a photo or PDF</span>
          </label>
          <input
            ref={inputRef}
            id="capture-file"
            className="capture-drop__input"
            type="file"
            accept="image/*,application/pdf"
            disabled={busy}
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <label htmlFor="capture-camera" className="btn btn-secondary btn--sm capture-drop__camera">
            Take a photo
          </label>
          <input
            id="capture-camera"
            className="capture-drop__camera-input"
            type="file"
            accept="image/*"
            capture="environment"
            disabled={busy}
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <p className="text-muted capture-drop__hint">PDF, JPEG, PNG or WebP, up to 8 MB.</p>
        </div>
      ) : null}

      {phase === "uploading" || phase === "reading" ? (
        <div className="capture-progress" aria-live="polite">
          <progress max="100" value={phase === "reading" ? 100 : progress} />
          <span>{phase === "reading" ? "Reading recipe…" : `Uploading… ${progress}%`}</span>
        </div>
      ) : null}

      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}

      {draft ? (
        <form className="capture-card" onSubmit={onSave}>
          <p className="capture-card__source">Found by: {SOURCE_LABELS[result?.source] || result?.source}</p>
          {result?.source === "manual" ? (
            <p className="text-muted">
              Prefer the catalog picker? <Link to="/recipes/new">Open the full recipe form</Link>.
            </p>
          ) : null}
          {result?.warnings?.length ? (
            <ul className="capture-card__warnings">
              {result.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          ) : null}

          <div className="form-group">
            <label htmlFor="capture-title">Title</label>
            <input id="capture-title" value={draft.title} onChange={(e) => updateField("title", e.target.value)} />
          </div>

          <fieldset className="capture-card__ingredients">
            <legend>Ingredients</legend>
            {draft.ingredients.length === 0 ? <p className="text-muted">No ingredients found.</p> : null}
            {draft.ingredients.map((l, i) => (
              <div key={l.key} className="capture-line">
                <input
                  aria-label={l.isNew ? `Amount for ingredient ${i + 1}` : `Amount for ${l.name}`}
                  className="capture-line__amount"
                  value={l.amount}
                  onChange={(e) => updateIngredient(l.key, { amount: e.target.value })}
                />
                {l.isNew ? (
                  <input
                    aria-label={`Ingredient name ${i + 1}`}
                    className="capture-line__name"
                    value={l.name}
                    placeholder="ingredient"
                    onChange={(e) => updateIngredient(l.key, { name: e.target.value })}
                  />
                ) : (
                  <span className="capture-line__name">
                    {l.name}{" "}
                    {l.matched ? (
                      <span className="capture-line__ok" aria-label="in catalog">✓</span>
                    ) : (
                      <span className="capture-line__warn">⚠ not in catalog — kept in instructions</span>
                    )}
                  </span>
                )}
                <button
                  type="button"
                  className="btn btn-secondary btn--sm"
                  aria-label={`Remove ${l.name || `ingredient ${i + 1}`}`}
                  onClick={() => removeIngredient(l.key)}
                >
                  ×
                </button>
              </div>
            ))}
            <button type="button" className="btn btn-secondary btn--sm" onClick={addIngredient}>
              Add ingredient
            </button>
            {draft.ingredients.some((l) => l.isNew) ? (
              <p className="text-muted capture-card__note">Added ingredients are saved in the instructions.</p>
            ) : null}
          </fieldset>

          <div className="form-group">
            <label htmlFor="capture-instructions">Instructions</label>
            <textarea
              id="capture-instructions"
              rows={6}
              value={draft.instructions}
              onChange={(e) => updateField("instructions", e.target.value)}
            />
          </div>

          <div className="cta-row">
            <button type="submit" className="btn" disabled={busy}>
              {phase === "saving" ? "Saving…" : "Save recipe"}
            </button>
            <button type="button" className="btn btn-secondary" onClick={onDiscard} disabled={busy}>
              Discard
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
