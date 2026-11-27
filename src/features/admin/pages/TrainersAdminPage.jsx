import { useEffect, useMemo, useState } from "react";
import { useAsync } from "../../../hooks/useAsync.js";
import { useForm } from "../../../hooks/useForm.js";
import { trainerService } from "../../../services/trainerService.js";
import { useToast } from "../../../context/ToastContext.jsx";
import { PageLoader } from "../../../components/common/Loading.jsx";
import EmptyState, { ErrorState } from "../../../components/common/EmptyState.jsx";
import Badge from "../../../components/common/Badge.jsx";
import Field from "../../../components/common/Field.jsx";
import Modal, { ConfirmDialog } from "../../../components/common/Modal.jsx";
import SearchBox, { matches } from "../components/SearchBox.jsx";
import { initials } from "../../../utils/format.js";

const EMPTY = { fullName: "", specialization: "", phone: "", email: "" };

export default function TrainersAdminPage() {
  const toast = useToast();
  const trainers = useAsync(() => trainerService.list({ all: true }), []);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState(null); // null | "new" | trainer
  const [toggling, setToggling] = useState(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => (trainers.data || []).filter((t) => matches(q, t.fullName, t.specialization, t.email)), [trainers.data, q]);

  async function toggle() {
    const t = toggling;
    setBusy(true);
    try {
      await trainerService.setActive(t.id, !t.isActive);
      toast.success(t.isActive ? `${t.fullName} deactivated. Past classes are kept.` : `${t.fullName} reactivated.`);
      setToggling(null);
      trainers.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (trainers.loading) return <PageLoader />;
  if (trainers.error) return <ErrorState error={trainers.error} onRetry={trainers.reload} />;

  return (
    <div className="page-dash">
      <header className="dash-head dash-head-row">
        <div>
          <h1>Trainers</h1>
          <p className="muted">{trainers.data.filter((t) => t.isActive).length} active. Inactive trainers stay on past classes but can't be assigned to new ones.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>Add trainer</button>
      </header>

      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Search by name or specialty" />
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No trainers match" />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Trainer</th><th>Specialization</th><th>Phone</th><th>Status</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className={t.isActive ? "" : "row-muted"}>
                  <td>
                    <span className="person">
                      <span className="avatar" aria-hidden="true">{initials(t.fullName)}</span>
                      <span><strong>{t.fullName}</strong><small>{t.email || "no email"}</small></span>
                    </span>
                  </td>
                  <td>{t.specialization}</td>
                  <td>{t.phone || "—"}</td>
                  <td><Badge status={t.isActive ? "ACTIVE" : "INACTIVE"} /></td>
                  <td className="td-actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(t)}>Edit</button>
                    <button type="button" className={`btn btn-sm ${t.isActive ? "btn-ghost-danger" : "btn-ghost"}`} onClick={() => setToggling(t)}>
                      {t.isActive ? "Deactivate" : "Reactivate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <TrainerModal trainer={editing} onClose={() => setEditing(null)} onSaved={() => trainers.reload()} />
      <ConfirmDialog
        open={Boolean(toggling)}
        title={toggling?.isActive ? "Deactivate this trainer?" : "Reactivate this trainer?"}
        message={toggling?.isActive ? `${toggling?.fullName} will be hidden from the public site and can't be assigned to new classes. Existing classes are unchanged.` : `${toggling?.fullName} will be listed again and available for new classes.`}
        confirmLabel={toggling?.isActive ? "Deactivate" : "Reactivate"}
        danger={toggling?.isActive}
        busy={busy}
        onConfirm={toggle}
        onClose={() => setToggling(null)}
      />
    </div>
  );
}

function TrainerModal({ trainer, onClose, onSaved }) {
  const toast = useToast();
  const isNew = trainer === "new";
  const { values, bind, reset, error, setError } = useForm(EMPTY);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (trainer) reset(isNew ? EMPTY : { fullName: trainer.fullName, specialization: trainer.specialization, phone: trainer.phone || "", email: trainer.email || "" });
  }, [trainer, isNew, reset]);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isNew) {
        await trainerService.create(values);
        toast.success("Trainer added.");
      } else {
        await trainerService.update(trainer.id, values);
        toast.success("Trainer updated.");
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={Boolean(trainer)} title={isNew ? "Add trainer" : "Edit trainer"} onClose={busy ? undefined : onClose}>
      <form onSubmit={submit} noValidate className="form">
        <Field label="Full name" required>{(id) => <input id={id} {...bind("fullName")} maxLength={100} autoFocus />}</Field>
        <Field label="Specialization" required hint="Shown on the public trainers page, e.g. “Yoga & Mobility”.">{(id) => <input id={id} {...bind("specialization")} maxLength={100} />}</Field>
        <div className="form-row">
          <Field label="Phone">{(id) => <input id={id} {...bind("phone")} maxLength={20} inputMode="tel" />}</Field>
          <Field label="Email">{(id) => <input id={id} type="email" {...bind("email")} maxLength={150} />}</Field>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : isNew ? "Add trainer" : "Save changes"}</button>
        </div>
      </form>
    </Modal>
  );
}
