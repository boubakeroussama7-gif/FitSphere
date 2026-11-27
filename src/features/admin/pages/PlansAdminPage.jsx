import { useEffect, useMemo, useState } from "react";
import { useAsync } from "../../../hooks/useAsync.js";
import { useForm } from "../../../hooks/useForm.js";
import { planService } from "../../../services/planService.js";
import { useToast } from "../../../context/ToastContext.jsx";
import { PageLoader } from "../../../components/common/Loading.jsx";
import EmptyState, { ErrorState } from "../../../components/common/EmptyState.jsx";
import Badge from "../../../components/common/Badge.jsx";
import Field from "../../../components/common/Field.jsx";
import Modal, { ConfirmDialog } from "../../../components/common/Modal.jsx";
import SearchBox, { matches } from "../components/SearchBox.jsx";
import { formatMoney, pluralize } from "../../../utils/format.js";

const EMPTY = { name: "", durationMonths: "1", price: "", description: "" };

export default function PlansAdminPage() {
  const toast = useToast();
  const plans = useAsync(() => planService.list({ all: true }), []);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState(null);
  const [toggling, setToggling] = useState(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => (plans.data || []).filter((p) => matches(q, p.name, p.description)), [plans.data, q]);

  async function toggle() {
    const p = toggling;
    setBusy(true);
    try {
      await planService.setActive(p.id, !p.isActive);
      toast.success(p.isActive ? `${p.name} deactivated. Existing subscriptions keep it.` : `${p.name} is available again.`);
      setToggling(null);
      plans.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (plans.loading) return <PageLoader />;
  if (plans.error) return <ErrorState error={plans.error} onRetry={plans.reload} />;

  return (
    <div className="page-dash">
      <header className="dash-head dash-head-row">
        <div>
          <h1>Membership plans</h1>
          <p className="muted">Inactive plans disappear from the public site and can't be sold, but historical subscriptions keep referring to them.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>New plan</button>
      </header>

      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Search plans" />
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No plans match" />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Plan</th><th>Duration</th><th>Price</th><th>Per month</th><th>Status</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className={p.isActive ? "" : "row-muted"}>
                  <td>
                    <strong>{p.name}</strong>
                    {p.description && <><br /><small className="muted">{p.description}</small></>}
                  </td>
                  <td>{pluralize(p.durationMonths, "month")}</td>
                  <td><strong>{formatMoney(p.price)}</strong></td>
                  <td className="muted">{formatMoney(p.price / p.durationMonths)}</td>
                  <td><Badge status={p.isActive ? "ACTIVE" : "INACTIVE"} /></td>
                  <td className="td-actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(p)}>Edit</button>
                    <button type="button" className={`btn btn-sm ${p.isActive ? "btn-ghost-danger" : "btn-ghost"}`} onClick={() => setToggling(p)}>
                      {p.isActive ? "Deactivate" : "Reactivate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PlanModal plan={editing} onClose={() => setEditing(null)} onSaved={() => plans.reload()} />
      <ConfirmDialog
        open={Boolean(toggling)}
        title={toggling?.isActive ? "Deactivate this plan?" : "Reactivate this plan?"}
        message={toggling?.isActive ? `${toggling?.name} will no longer be offered to new or renewing members. Current subscriptions are not affected.` : `${toggling?.name} will be offered again.`}
        confirmLabel={toggling?.isActive ? "Deactivate" : "Reactivate"}
        danger={toggling?.isActive}
        busy={busy}
        onConfirm={toggle}
        onClose={() => setToggling(null)}
      />
    </div>
  );
}

function PlanModal({ plan, onClose, onSaved }) {
  const toast = useToast();
  const isNew = plan === "new";
  const { values, bind, reset, error, setError } = useForm(EMPTY);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (plan) reset(isNew ? EMPTY : { name: plan.name, durationMonths: String(plan.durationMonths), price: String(plan.price), description: plan.description || "" });
  }, [plan, isNew, reset]);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const payload = { ...values, durationMonths: Number(values.durationMonths), price: Number(values.price) };
    try {
      if (isNew) {
        await planService.create(payload);
        toast.success("Plan created.");
      } else {
        await planService.update(plan.id, payload);
        toast.success("Plan updated.");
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
    <Modal open={Boolean(plan)} title={isNew ? "New plan" : "Edit plan"} onClose={busy ? undefined : onClose}>
      <form onSubmit={submit} noValidate className="form">
        <Field label="Plan name" required>{(id) => <input id={id} {...bind("name")} maxLength={100} autoFocus />}</Field>
        <div className="form-row">
          <Field label="Duration (months)" required>{(id) => <input id={id} type="number" min="1" step="1" {...bind("durationMonths")} />}</Field>
          <Field label="Price (TND)" required>{(id) => <input id={id} type="number" min="0" step="0.01" {...bind("price")} />}</Field>
        </div>
        <Field label="Description" hint="One or two sentences shown on the public plans page.">
          {(id) => <textarea id={id} rows={3} {...bind("description")} maxLength={2000} />}
        </Field>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : isNew ? "Create plan" : "Save changes"}</button>
        </div>
      </form>
    </Modal>
  );
}
