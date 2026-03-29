import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { fetchRecipes } from "../api.js";

export default function RecipesListPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const welcome = location.state?.welcome;
  const role = location.state?.role;
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [limit] = useState(20);
  const [offset, setOffset] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchRecipes({ limit, offset });
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
    } catch (e) {
      setError(e.message || "Could not load recipes");
    } finally {
      setLoading(false);
    }
  }, [limit, offset]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (welcome) {
      const t = setTimeout(() => navigate(".", { replace: true, state: {} }), 4000);
      return () => clearTimeout(t);
    }
  }, [welcome, navigate]);

  if (loading) {
    return (
      <div>
        <h1 className="page-title">Recipes</h1>
        {welcome ? (
          <div className="alert alert-success" style={{ marginBottom: "1rem" }}>
            Welcome, {welcome}. Your role: <strong>{role}</strong>.
          </div>
        ) : null}
        <div className="state-block card">
          <div className="spinner" aria-hidden />
          <p>Loading recipes…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="state-block card">
        <p role="alert">{error}</p>
        <button type="button" className="btn" onClick={load} style={{ marginTop: "1rem" }}>
          Try again
        </button>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div>
        <h1 className="page-title">Recipes</h1>
        {welcome ? (
          <div className="alert alert-success" style={{ marginBottom: "1rem" }}>
            Welcome, {welcome}. Your role: <strong>{role}</strong>.
          </div>
        ) : null}
        <div className="state-block card">
          <p>No recipes yet. Create your first one and help other cooks discover something new.</p>
          <Link to="/recipes/new" className="btn" style={{ marginTop: "1rem", display: "inline-flex" }}>
            Add a recipe
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="page-title">Recipes</h1>
      {welcome ? (
        <div className="alert alert-success" style={{ marginBottom: "1rem" }}>
          Welcome, {welcome}. Your role: <strong>{role}</strong>.
        </div>
      ) : null}
      <p className="page-lead">
        Paginated list ({items.length} of {total}). Use the controls to page through results.
      </p>
      <ul className="recipe-list">
        {items.map((r) => (
          <li key={r.id}>
            <h3>{r.title}</h3>
            <div className="recipe-meta">
              By {r.author?.username ?? "Unknown"} ·{" "}
              {r.createdAt ? new Date(r.createdAt).toLocaleDateString() : ""}
            </div>
            <p className="recipe-snippet">{r.instructions}</p>
          </li>
        ))}
      </ul>
      <div className="cta-row" style={{ marginTop: "1.25rem" }}>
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
        <Link to="/recipes/new" className="btn">
          Add recipe
        </Link>
      </div>
    </div>
  );
}
