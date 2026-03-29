import { Link, NavLink } from "react-router-dom";
import ThemeToggle from "./ThemeToggle.jsx";

const linkStyle = ({ isActive }) => ({
  fontWeight: isActive ? 700 : 500,
});

export default function Layout({ children }) {
  return (
    <div className="layout">
      <header className="layout-header">
        <Link to="/" className="brand">
          SmartChef
        </Link>
        <nav className="nav-links" aria-label="Main">
          <NavLink to="/" end style={linkStyle}>
            Home
          </NavLink>
          <NavLink to="/recipes" style={linkStyle}>
            Recipes
          </NavLink>
          <NavLink to="/recipes/new" style={linkStyle}>
            Add recipe
          </NavLink>
          <NavLink to="/login" style={linkStyle}>
            Login
          </NavLink>
          <NavLink to="/register" style={linkStyle}>
            Register
          </NavLink>
          <ThemeToggle />
        </nav>
      </header>
      <main className="layout-main">{children}</main>
    </div>
  );
}
