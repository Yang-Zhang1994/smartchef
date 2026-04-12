import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { loginUser } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";

const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { applySession } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const next = {};
    const em = email.trim().toLowerCase();
    if (!em) next.email = "Email is required";
    else if (!emailOk(em)) next.email = "Enter a valid email";
    if (!password) next.password = "Password is required";
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError("");
    if (!validate()) return;
    setSubmitting(true);
    try {
      const data = await loginUser({
        email: email.trim().toLowerCase(),
        password,
      });
      const u = data?.user;
      if (u) applySession(u);
      const role = u?.role ?? "user";
      const from = location.state?.from;
      const to =
        typeof from === "string" &&
        from.startsWith("/") &&
        from !== "/login" &&
        from !== "/register"
          ? from
          : "/recipes";
      navigate(to, { state: { welcome: u?.username, role } });
    } catch (err) {
      setServerError(err.message || "Login failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card">
      <h1 className="page-title">Log in</h1>
      <p className="page-lead">Sign in with your email and password. Your role is returned from the server.</p>
      {serverError ? <div className="alert alert-error">{serverError}</div> : null}
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setFieldErrors(({ email: _omit, ...rest }) => rest);
            }}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "login-email-err" : undefined}
          />
          {fieldErrors.email ? (
            <div id="login-email-err" className="form-error">
              {fieldErrors.email}
            </div>
          ) : null}
        </div>
        <div className="form-group">
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setFieldErrors(({ password: _omit, ...rest }) => rest);
            }}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? "login-password-err" : undefined}
          />
          {fieldErrors.password ? (
            <div id="login-password-err" className="form-error">
              {fieldErrors.password}
            </div>
          ) : null}
        </div>
        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? "Signing in…" : "Log in"}
        </button>
      </form>
      <p className="form-footer-note">
        Need an account? <Link to="/register">Register</Link>
      </p>
    </div>
  );
}
