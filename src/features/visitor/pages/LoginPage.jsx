import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { homeFor, useAuth } from "../../../context/AuthContext.jsx";
import Field from "../../../components/common/Field.jsx";

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to={homeFor(user)} replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    try {
      const u = await login(email.trim(), password);
      const from = location.state?.from;
      navigate(from && from.startsWith(homeFor(u)) ? from : homeFor(u), { replace: true });
    } catch (err) {
      setError(
        err.code === "INVALID_CREDENTIALS"
          ? "Incorrect email or password, or the account is inactive."
          : err.message
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <div className="login-panel">
        <h1>Log in</h1>
        <p className="muted">
          Accounts are created at the reception desk when you join. Use the email and password the team gave you.
        </p>
        <form onSubmit={handleSubmit} noValidate>
          <Field label="Email" required>
            {(id) => (
              <input
                id={id}
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
              />
            )}
          </Field>
          <Field label="Password" required>
            {(id) => (
              <input
                id={id}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </Field>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
            {busy ? "Signing in…" : "Log in"}
          </button>
        </form>
        <p className="login-help">
          Forgot your password? Ask at the reception desk and the team will reset it for you.
        </p>
      </div>
      <aside className="login-side">
        <blockquote>
          “Seats go fast for the 07:30 HIIT. Book the night before.”
        </blockquote>
        <p>— every regular, eventually</p>
      </aside>
    </div>
  );
}
