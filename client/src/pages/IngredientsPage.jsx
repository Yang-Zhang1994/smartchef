import { useCallback, useEffect, useState } from "react";
import {
  createIngredient,
  deleteIngredient,
  fetchIngredients,
  updateIngredient,
} from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useDebouncedValue } from "../hooks/useDebouncedValue.js";

export default function IngredientsPage() {
  const { isAdmin } = useAuth();
  const [searchInput, setSearchInput] = useState("");
  const debouncedQ = useDebouncedValue(searchInput, 300);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [limit] = useState(40);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [newName, setNewName] = useState("");
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState("");
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState(null);

  const [deletingId, setDeletingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchIngredients({
        limit,
        offset,
        q: debouncedQ || undefined,
      });
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
    } catch (e) {
      setError(e.message || "Could not load ingredients");
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [limit, offset, debouncedQ]);

  useEffect(() => {
    setOffset(0);
  }, [debouncedQ]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setCreateBusy(true);
    setCreateError(null);
    try {
      await createIngredient({ name });
      setNewName("");
      await load();
    } catch (err) {
      setCreateError(err.message || "Could not create ingredient");
    } finally {
      setCreateBusy(false);
    }
  }

  function startEdit(ing) {
    setEditingId(ing.id);
    setEditDraft(ing.name);
    setEditError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditDraft("");
    setEditError(null);
  }

  async function saveEdit() {
    if (editingId == null) return;
    const name = editDraft.trim();
    if (!name) {
      setEditError("Name is required");
      return;
    }
    setEditBusy(true);
    setEditError(null);
    try {
      await updateIngredient(editingId, { name });
      cancelEdit();
      await load();
    } catch (err) {
      setEditError(err.message || "Could not update ingredient");
    } finally {
      setEditBusy(false);
    }
  }

  async function handleDelete(ing) {
    if (!window.confirm(`Delete ingredient “${ing.name}”? Recipe links to this item will be removed.`)) {
      return;
    }
    setDeletingId(ing.id);
    try {
      await deleteIngredient(ing.id);
      if (editingId === ing.id) cancelEdit();
      await load();
    } catch (err) {
      window.alert(err.message || "Could not delete ingredient");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <h1 className="page-title">Ingredients</h1>
      <p className="page-lead">
        {isAdmin
          ? "Browse and manage the shared pantry. Renaming or deleting an ingredient updates how it appears in recipes that reference it; deletes remove those recipe lines (cascade)."
          : "Browse the shared pantry list. Admins can add, edit, or delete ingredients when signed in."}
      </p>

      {isAdmin ? (
        <section className="card card--section" aria-labelledby="ing-admin-heading">
          <h2 id="ing-admin-heading" className="section-heading">
            Admin: add ingredient
          </h2>
          <form className="ingredient-admin-form" onSubmit={handleCreate}>
            <div className="form-group">
              <label htmlFor="ing-new-name">Name</label>
              <input
                id="ing-new-name"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Kale"
                maxLength={120}
                autoComplete="off"
              />
            </div>
            {createError ? <div className="alert alert-error">{createError}</div> : null}
            <button type="submit" className="btn" disabled={createBusy || !newName.trim()}>
              {createBusy ? "Creating…" : "Create ingredient"}
            </button>
          </form>
        </section>
      ) : null}

      <div className="filters-toolbar card">
        <div className="form-group">
          <label htmlFor="ing-search">Search by name</label>
          <input
            id="ing-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="e.g. tomato"
            autoComplete="off"
          />
        </div>
      </div>

      {loading ? (
        <div className="state-block card">
          <div className="spinner" aria-hidden />
          <p>Loading ingredients…</p>
        </div>
      ) : null}

      {!loading && error ? (
        <div className="state-block card">
          <p role="alert">{error}</p>
          <button type="button" className="btn" onClick={load}>
            Try again
          </button>
        </div>
      ) : null}

      {!loading && !error && !items.length ? (
        <div className="state-block card">
          <p>No ingredients found. Try another search or add one if you are an admin.</p>
        </div>
      ) : null}

      {!loading && !error && items.length > 0 ? (
        <>
          <p className="recipe-meta ingredients-range">
            Showing {offset + 1}–{Math.min(offset + items.length, total)} of {total}
            {debouncedQ ? ` matching “${debouncedQ}”` : ""}
          </p>
          <ul className="recipe-list">
            {items.map((ing) => (
              <li key={ing.id}>
                {isAdmin && editingId === ing.id ? (
                  <div className="ingredient-admin-edit">
                    <div className="form-group">
                      <label htmlFor={`ing-edit-${ing.id}`}>Edit name</label>
                      <input
                        id={`ing-edit-${ing.id}`}
                        type="text"
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        maxLength={120}
                        autoComplete="off"
                        disabled={editBusy}
                      />
                    </div>
                    {editError ? <div className="form-error">{editError}</div> : null}
                    <div className="cta-row">
                      <button type="button" className="btn" disabled={editBusy} onClick={saveEdit}>
                        {editBusy ? "Saving…" : "Save"}
                      </button>
                      <button type="button" className="btn btn-secondary" disabled={editBusy} onClick={cancelEdit}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="recipe-item-row">
                    <div className="recipe-item-row__main">
                      <strong>{ing.name}</strong>
                      <div className="recipe-meta">id {ing.id}</div>
                    </div>
                    {isAdmin ? (
                      <div className="ingredient-admin-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn--sm"
                          disabled={deletingId !== null}
                          onClick={() => startEdit(ing)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn--sm btn--danger-outline"
                          disabled={deletingId !== null}
                          aria-busy={deletingId === ing.id}
                          onClick={() => handleDelete(ing)}
                        >
                          {deletingId === ing.id ? "Deleting…" : "Delete"}
                        </button>
                      </div>
                    ) : null}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className="cta-row cta-row--after-card">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={offset === 0}
              onClick={() => setOffset((o) => Math.max(0, o - limit))}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={offset + limit >= total}
              onClick={() => setOffset((o) => o + limit)}
            >
              Next
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
