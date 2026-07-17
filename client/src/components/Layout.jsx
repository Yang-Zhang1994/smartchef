import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import DocumentTitle from "./DocumentTitle.jsx";
import ServerWakeupNotice from "./ServerWakeupNotice.jsx";
import ThemeToggle from "./ThemeToggle.jsx";

const linkStyle = ({ isActive }) => ({
  fontWeight: isActive ? 700 : 500,
});

export default function Layout({ children }) {
  const { user, logout, isAdmin } = useAuth();

  return (
    <div className="layout">
      <DocumentTitle />
      <a
        href="#main-content"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        Skip to main content
      </a>
      <header className="layout-header">
        <div className="layout-header-brand-row">
          <Link to="/" className="brand">
            SmartChef
          </Link>
          <ThemeToggle />
        </div>
        <nav className="nav-links" aria-label="Primary navigation">
          <NavLink to="/" end style={linkStyle}>
            Home
          </NavLink>
          <NavLink to="/recipes" style={linkStyle}>
            Recipes
          </NavLink>
          <NavLink to="/search" style={linkStyle}>
            Search
          </NavLink>
          <NavLink to="/ingredients" style={linkStyle}>
            Ingredients
          </NavLink>
          {user ? (
            <NavLink to="/recipes/new" style={linkStyle}>
              Add recipe
            </NavLink>
          ) : null}
          {user ? (
            <span className="nav-user">
              {user.username}
              {isAdmin ? <span className="nav-user-badge">admin</span> : null}
            </span>
          ) : null}
          {!user ? (
            <>
              <NavLink to="/login" style={linkStyle}>
                Login
              </NavLink>
              <NavLink to="/register" style={linkStyle}>
                Register
              </NavLink>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn--nav-logout"
              onClick={() => logout()}
            >
              Log out
            </button>
          )}
        </nav>
      </header>
      <ServerWakeupNotice />
      <main id="main-content" className="layout-main" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
