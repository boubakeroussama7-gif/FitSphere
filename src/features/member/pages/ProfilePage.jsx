import { useState } from "react";
import { useAuth } from "../../../context/AuthContext.jsx";
import { useToast } from "../../../context/ToastContext.jsx";
import { userService } from "../../../services/userService.js";
import Field from "../../../components/common/Field.jsx";

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const toast = useToast();

  const [fullName, setFullName] = useState(user?.fullName || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState("");

  async function saveProfile(e) {
    e.preventDefault();
    setProfileError("");
    if (!fullName.trim()) return setProfileError("Full name is required.");
    setProfileBusy(true);
    try {
      const result = await userService.updateProfile({ fullName: fullName.trim(), phone: phone.trim() });
      setUser(result.user);
      toast.success("Profile saved.");
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setProfileBusy(false);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    setPwError("");
    if (newPassword.length < 6) return setPwError("New password must be at least 6 characters.");
    if (/\s/.test(newPassword)) return setPwError("New password cannot contain spaces.");
    if (newPassword !== confirm) return setPwError("The two new passwords don't match.");
    setPwBusy(true);
    try {
      await userService.changePassword(currentPassword, newPassword);
      toast.success("Password changed.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");
    } catch (err) {
      setPwError(err.message);
    } finally {
      setPwBusy(false);
    }
  }

  return (
    <div className="page-dash">
      <header className="dash-head">
        <h1>My profile</h1>
        <p className="muted">Your login email is managed by the gym; ask at the reception desk to change it.</p>
      </header>

      <div className="form-grid">
        <form className="panel" onSubmit={saveProfile} noValidate>
          <header className="panel-head"><h2>Contact details</h2></header>
          <Field label="Email">
            {(id) => <input id={id} type="email" value={user?.email || ""} disabled />}
          </Field>
          <Field label="Full name" required>
            {(id) => <input id={id} value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={100} />}
          </Field>
          <Field label="Phone" hint="Used by the team to reach you about class changes.">
            {(id) => <input id={id} value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} inputMode="tel" />}
          </Field>
          {profileError && <p className="form-error" role="alert">{profileError}</p>}
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={profileBusy}>
              {profileBusy ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>

        <form className="panel" onSubmit={savePassword} noValidate>
          <header className="panel-head"><h2>Password</h2></header>
          <Field label="Current password" required>
            {(id) => <input id={id} type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />}
          </Field>
          <Field label="New password" required hint="At least 6 characters, no spaces.">
            {(id) => <input id={id} type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />}
          </Field>
          <Field label="Repeat new password" required>
            {(id) => <input id={id} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}
          </Field>
          {pwError && <p className="form-error" role="alert">{pwError}</p>}
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={pwBusy}>
              {pwBusy ? "Changing…" : "Change password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
