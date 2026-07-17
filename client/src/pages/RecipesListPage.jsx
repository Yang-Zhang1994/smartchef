import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { deleteRecipe, fetchRecipes } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useDebouncedValue } from "../hooks/useDebouncedValue.js";

export default function RecipesListPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const welcome = location.state?.welcome;
  const role = location.state?.role;

  const [searchInput, setSearchInput] = useState("");
  const debouncedQ = useDebouncedValue(searchInput, 300);
  const [authorFilter, setAuthorFilter] = useState("all");

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [slowLoad, setSlowLoad] = useState(false);
  const [limit] = useState(20);
  const [offset, setOffset] = useState(0);
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState(null);

  const authorId =
    user && authorFilter === "mine" ? user.id : undefined;

  const hasActiveFilters =
    Boolean(debouncedQ.trim()) || authorFilter === "mine";

  useEffect(() => {
    setOffset(0);
  }, [debouncedQ, authorFilter]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchRecipes({
        limit,
        offset,
        q: debouncedQ.trim() || undefined,
        authorId,
      });
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
    } catch (e) {
      setError(e.message || "Could not load recipes");
    } finally {
      setLoading(false);
    }
  }, [limit, offset, debouncedQ, authorId]);

  const refreshListSilent = useCallback(async () => {
    const data = await fetchRecipes({
      limit,
      offset,
      q: debouncedQ.trim() || undefined,
      authorId,
    });
    setItems(data.items ?? []);
    setTotal(data.total ?? 0);
  }, [limit, offset, debouncedQ, authorId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!loading) {
      setSlowLoad(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setSlowLoad(true), 1200);
    return () => window.clearTimeout(timer);
  }, [loading]);

  function canDeleteRecipe(r) {
    if (!user) return false;
    if (user.role === "admin") return true;
    return r.author?.id === user.id;
  }

  async function handleDeleteRecipe(r) {
    if (!window.confirm(`Delete “${r.title}”? This cannot be undone.`)) return;
    const snapshot = { items, total };
    setDeletingId(r.id);
    setDeleteError(null);
    setItems((prev) => prev.filter((i) => i.id !== r.id));
    setTotal((t) => Math.max(0, t - 1));
    try {
      await deleteRecipe(r.id);
    } catch (e) {
      setItems(snapshot.items);
      setTotal(snapshot.total);
      setDeleteError(e.message || "Could not delete recipe.");
      setDeletingId(null);
      return;
    }
    try {
      await refreshListSilent();
    } catch {
      setDeleteError("Recipe was removed, but the list could not refresh. Try reloading the page.");
    }
    setDeletingId(null);
  }

  useEffect(() => {
    if (welcome) {
      const t = setTimeout(() => navigate(".", { replace: true, state: {} }), 4000);
      return () => clearTimeout(t);
    }
  }, [welcome, navigate]);

  useEffect(() => {
    if (authorFilter === "mine" && !user) {
      setAuthorFilter("all");
    }
  }, [authorFilter, user]);

  function clearFilters() {
    setSearchInput("");
    setAuthorFilter("all");
  }

  const headerExtras = welcome ? (
    <div className="alert alert-success alert--spaced">
      Welcome, {welcome}. Your role: <strong>{role}</strong>.
    </div>
  ) : null;

  if (loading) {
    return (
      <div>
        <h1 className="page-title">Recipes</h1>
        {headerExtras}
        <div className="filters-toolbar card">
          <div className="form-group">
            <label htmlFor="recipe-search">Search recipes</label>
            <input id="recipe-search" type="search" value={searchInput} readOnly />
          </div>
        </div>
        <div className="state-block card">
          <div className="spinner" aria-hidden />
          <p>Loading recipes…</p>
          {slowLoad ? (
            <p className="page-lead" role="status">
              The free-tier demo API may take up to 60 seconds to wake after inactivity. Please wait—
              this page will update when the database responds.
            </p>
          ) : null}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <h1 className="page-title">Recipes</h1>
        {headerExtras}
        <div className="state-block card">
          <p role="alert">{error}</p>
          <button type="button" className="btn" onClick={load}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!items.length && deletingId !== null) {
    return (
      <div>
        <h1 className="page-title">Recipes</h1>
        {headerExtras}
        <div className="filters-toolbar card">
          <div className="form-group">
            <label htmlFor="recipe-search">Search recipes (debounced 300ms)</label>
            <input
              id="recipe-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Title or instructions (any case)…"
              autoComplete="off"
            />
          </div>
          {user ? (
            <div className="form-group">
              <label htmlFor="author-filter">Filter</label>
              <select
                id="author-filter"
                value={authorFilter}
                onChange={(e) => setAuthorFilter(e.target.value)}
              >
                <option value="all">All recipes</option>
                <option value="mine">My recipes only</option>
              </select>
            </div>
          ) : null}
        </div>
        <div className="state-block card">
          <div className="spinner" aria-hidden />
          <p>Updating the list after delete…</p>
        </div>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div>
        <h1 className="page-title">Recipes</h1>
        {headerExtras}
        <div className="filters-toolbar card">
          <div className="form-group">
            <label htmlFor="recipe-search">Search recipes (debounced 300ms)</label>
            <input
              id="recipe-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Title or instructions (any case)…"
              autoComplete="off"
            />
          </div>
          {user ? (
            <div className="form-group">
              <label htmlFor="author-filter">Filter</label>
              <select
                id="author-filter"
                value={authorFilter}
                onChange={(e) => setAuthorFilter(e.target.value)}
              >
                <option value="all">All recipes</option>
                <option value="mine">My recipes only</option>
              </select>
            </div>
          ) : null}
        </div>
        <div className="state-block card">
          {hasActiveFilters ? (
            <>
              <p>No recipes match your search or filters.</p>
              <button type="button" className="btn btn-secondary" onClick={clearFilters}>
                Clear filters
              </button>
            </>
          ) : (
            <>
              <p>No recipes yet. Create your first one and help other cooks discover something new.</p>
              {user ? (
                <Link to="/recipes/new" className="btn">
                  Add a recipe
                </Link>
              ) : (
                <Link to="/login" state={{ from: "/recipes/new" }} className="btn">
                  Log in to add a recipe
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  const rangeEnd = Math.min(offset + items.length, total);

  return (
    <div>
      <h1 className="page-title">Recipes</h1>
      {headerExtras}
      <div className="filters-toolbar card">
        <div className="form-group">
          <label htmlFor="recipe-search">Search recipes (debounced 300ms)</label>
          <input
            id="recipe-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Title or instructions (any case)…"
            autoComplete="off"
          />
        </div>
        {user ? (
          <div className="form-group">
            <label htmlFor="author-filter">Filter</label>
            <select
              id="author-filter"
              value={authorFilter}
              onChange={(e) => setAuthorFilter(e.target.value)}
            >
              <option value="all">All recipes</option>
              <option value="mine">My recipes only</option>
            </select>
          </div>
        ) : null}
      </div>
      <p className="page-lead">
        Showing {offset + 1}–{rangeEnd} of {total}
        {debouncedQ.trim() ? ` · matches “${debouncedQ.trim()}” in title or instructions` : ""}
        {authorFilter === "mine" ? " · your recipes only" : ""}
      </p>
      {deleteError ? (
        <div className="alert alert-error alert--spaced" role="alert">
          {deleteError}{" "}
          <button
            type="button"
            className="btn btn-secondary btn--inline"
            onClick={() => {
              setDeleteError(null);
              load();
            }}
          >
            Retry refresh
          </button>
        </div>
      ) : null}
      <ul className="recipe-list">
        {items.map((r) => (
          <li key={r.id}>
            <div className="recipe-item-row">
              <div className="recipe-item-row__main">
                <h3 className="recipe-item-row__title">
                  <Link className="recipe-title-link" to={`/recipes/${r.id}`}>
                    {r.title}
                  </Link>
                </h3>
                <div className="recipe-meta">
                  By {r.author?.username ?? "Unknown"} ·{" "}
                  {r.createdAt ? new Date(r.createdAt).toLocaleDateString() : ""}
                </div>
                <p className="recipe-snippet">{r.instructions}</p>
              </div>
              {canDeleteRecipe(r) ? (
                <button
                  type="button"
                  className="btn btn-secondary btn--sm btn--danger-outline"
                  disabled={deletingId !== null}
                  aria-busy={deletingId === r.id}
                  onClick={() => handleDeleteRecipe(r)}
                >
                  {deletingId === r.id ? "Deleting…" : "Delete"}
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      <div className="cta-row cta-row--page">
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
        {user ? (
          <Link to="/recipes/new" className="btn">
            Add recipe
          </Link>
        ) : (
          <Link to="/login" state={{ from: "/recipes/new" }} className="btn btn-secondary">
            Log in to add
          </Link>
        )}
      </div>
    </div>
  );
}
