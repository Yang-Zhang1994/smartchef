import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { registerUser } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";

const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

function buildRegErrors(email, password, username) {
  const next = {};
  const em = email.trim().toLowerCase();
  if (!em) next.email = "Email is required";
  else if (!emailOk(em)) next.email = "Enter a valid email";
  if (!password) next.password = "Password is required";
  else if (password.length < 8) next.password = "Use at least 8 characters";
  if (!username.trim()) next.username = "Username is required";
  else if (username.trim().length < 2) next.username = "Username must be at least 2 characters";
  else if (username.trim().length > 50) next.username = "Username must be at most 50 characters";
  return next;
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const { applySession } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [touched, setTouched] = useState({
    email: false,
    username: false,
    password: false,
  });
  const [submitAttempted, setSubmitAttempted] = useState(false);

  useEffect(() => {
    const full = buildRegErrors(email, password, username);
    const next = {};
    for (const key of ["email", "username", "password"]) {
      if (touched[key] || submitAttempted) {
        if (full[key]) next[key] = full[key];
      }
    }
    setFieldErrors(next);
  }, [
    email,
    password,
    username,
    touched.email,
    touched.username,
    touched.password,
    submitAttempted,
  ]);

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError("");
    setSubmitAttempted(true);
    const blocking = buildRegErrors(email, password, username);
    if (Object.keys(blocking).length > 0) return;
    setSubmitting(true);
    try {
      const data = await registerUser({
        email: email.trim().toLowerCase(),
        password,
        username: username.trim(),
      });
      const u = data?.user;
      if (u) applySession(u);
      navigate("/recipes", {
        state: { welcome: u?.username, role: u?.role },
      });
    } catch (err) {
      setServerError(err.message || "Registration failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card">
      <h1 className="page-title">Register</h1>
      <p className="page-lead">Create a SmartChef account. New users get the default &quot;user&quot; role.</p>
      {serverError ? <div className="alert alert-error">{serverError}</div> : null}
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label htmlFor="reg-email">Email</label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setTouched((t) => ({ ...t, email: true }));
            }}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "reg-email-err" : undefined}
          />
          {fieldErrors.email ? (
            <div id="reg-email-err" className="form-error">
              {fieldErrors.email}
            </div>
          ) : null}
        </div>
        <div className="form-group">
          <label htmlFor="reg-username">Username</label>
          <input
            id="reg-username"
            type="text"
            autoComplete="username"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              setTouched((t) => ({ ...t, username: true }));
            }}
            aria-invalid={Boolean(fieldErrors.username)}
            aria-describedby={fieldErrors.username ? "reg-username-err" : undefined}
          />
          {fieldErrors.username ? (
            <div id="reg-username-err" className="form-error">
              {fieldErrors.username}
            </div>
          ) : null}
        </div>
        <div className="form-group">
          <label htmlFor="reg-password">Password</label>
          <input
            id="reg-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setTouched((t) => ({ ...t, password: true }));
            }}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? "reg-password-err" : undefined}
          />
          {fieldErrors.password ? (
            <div id="reg-password-err" className="form-error">
              {fieldErrors.password}
            </div>
          ) : null}
        </div>
        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? "Creating…" : "Create account"}
        </button>
      </form>
      <p className="form-footer-note">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </div>
  );
}
