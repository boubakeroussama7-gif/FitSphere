import { useState } from "react";
import { useAuth } from "../../../context/AuthContext.jsx";
import { useToast } from "../../../context/ToastContext.jsx";
import { userService } from "../../../services/userService.js";
import Field from "../../../components/common/Field.jsx";

/** Administrator self-service: change the password of the signed-in admin. */
export default function AccountPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (newPassword.length < 6) return setError("New password must be at least 6 characters.");
    if (/\s/.test(newPassword)) return setError("New password cannot contain spaces.");
    if (newPassword !== confirm) return setError("The two new passwords don't match.");
    setBusy(true);
    try {
      await userService.changePassword(currentPassword, newPassword);
      toast.success("Password changed.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-dash">
      <header className="dash-head">
        <h1>My account</h1>
        <p className="muted">Signed in as {user?.fullName} ({user?.email}).</p>
      </header>
      <div className="form-grid">
        <form className="panel" onSubmit={submit} noValidate>
          <header className="panel-head"><h2>Change password</h2></header>
          <p className="muted small">
            If this is a fresh installation, change the demo administrator password now.
          </p>
          <Field label="Current password" required>
            {(id) => <input id={id} type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />}
          </Field>
          <Field label="New password" required hint="At least 6 characters, no spaces.">
            {(id) => <input id={id} type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />}
          </Field>
          <Field label="Repeat new password" required>
            {(id) => <input id={id} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}
          </Field>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Changing…" : "Change password"}</button>
          </div>
        </form>
        <aside className="panel">
          <header className="panel-head"><h2>Other administrators</h2></header>
          <p className="muted">
            Additional administrator accounts can be promoted from the Members list (Edit → role), or created directly in the database. Administrator accounts do not hold subscriptions.
          </p>
        </aside>
      </div>
    </div>
  );
}
