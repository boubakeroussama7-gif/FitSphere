import { useEffect, useMemo, useState } from "react";
import { useAsync } from "../../../hooks/useAsync.js";
import { useForm } from "../../../hooks/useForm.js";
import { userService } from "../../../services/userService.js";
import { planService } from "../../../services/planService.js";
import { subscriptionService } from "../../../services/subscriptionService.js";
import { paymentService } from "../../../services/paymentService.js";
import { bookingService } from "../../../services/bookingService.js";
import { useToast } from "../../../context/ToastContext.jsx";
import { PageLoader } from "../../../components/common/Loading.jsx";
import EmptyState, { ErrorState } from "../../../components/common/EmptyState.jsx";
import Badge from "../../../components/common/Badge.jsx";
import Field from "../../../components/common/Field.jsx";
import Modal, { ConfirmDialog } from "../../../components/common/Modal.jsx";
import SearchBox, { matches } from "../components/SearchBox.jsx";
import MemberCreateModal from "../components/MemberCreateModal.jsx";
import RenewModal from "../components/RenewModal.jsx";
import { formatDate, formatDateTime, formatMoney, formatTime, initials } from "../../../utils/format.js";

export default function MembersPage() {
  const toast = useToast();
  const members = useAsync(() => userService.list({ role: "MEMBER" }), []);
  const plans = useAsync(() => planService.list(), []);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [renewing, setRenewing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [toggling, setToggling] = useState(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(
    () =>
      (members.data || []).filter(
        (m) => (status === "ALL" || m.accountStatus === status) && matches(q, m.fullName, m.email, m.phone)
      ),
    [members.data, q, status]
  );

  async function toggleStatus() {
    const m = toggling;
    const next = m.accountStatus === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    setBusy(true);
    try {
      await userService.setStatus(m.id, next);
      toast.success(next === "INACTIVE" ? `${m.fullName} deactivated. Their history is kept.` : `${m.fullName} reactivated.`);
      setToggling(null);
      members.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (members.loading || plans.loading) return <PageLoader />;
  if (members.error) return <ErrorState error={members.error} onRetry={members.reload} />;

  const activeCount = members.data.filter((m) => m.accountStatus === "ACTIVE").length;

  return (
    <div className="page-dash">
      <header className="dash-head dash-head-row">
        <div>
          <h1>Members</h1>
          <p className="muted">{activeCount} active · {members.data.length - activeCount} inactive</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
          New member
        </button>
      </header>

      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Search by name, email or phone" />
        <div className="segmented" role="group" aria-label="Filter by status">
          {["ALL", "ACTIVE", "INACTIVE"].map((s) => (
            <button key={s} type="button" className={status === s ? "is-active" : ""} onClick={() => setStatus(s)}>
              {s === "ALL" ? "All" : s === "ACTIVE" ? "Active" : "Inactive"}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState title={members.data.length === 0 ? "No members yet" : "No members match"}>
          {members.data.length === 0 ? "Create the first member once their payment has been received." : "Try a different search or filter."}
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Phone</th>
                <th>Joined</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id} className={m.accountStatus === "INACTIVE" ? "row-muted" : ""}>
                  <td>
                    <button type="button" className="person" onClick={() => setViewing(m)}>
                      <span className="avatar" aria-hidden="true">{initials(m.fullName)}</span>
                      <span>
                        <strong>{m.fullName}</strong>
                        <small>{m.email}</small>
                      </span>
                    </button>
                  </td>
                  <td>{m.phone || "—"}</td>
                  <td className="muted">{formatDate(m.createdAt?.slice(0, 10), { weekday: false, year: true })}</td>
                  <td><Badge status={m.accountStatus} /></td>
                  <td className="td-actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setViewing(m)}>Details</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(m)}>Edit</button>
                    {m.accountStatus === "ACTIVE" && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRenewing(m)}>Renew</button>
                    )}
                    <button type="button" className={`btn btn-sm ${m.accountStatus === "ACTIVE" ? "btn-ghost-danger" : "btn-ghost"}`} onClick={() => setToggling(m)}>
                      {m.accountStatus === "ACTIVE" ? "Deactivate" : "Reactivate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <MemberCreateModal open={creating} plans={plans.data || []} onClose={() => setCreating(false)} onCreated={() => members.reload()} />
      <RenewModal open={Boolean(renewing)} member={renewing} plans={plans.data || []} onClose={() => setRenewing(null)} onRenewed={() => members.reload()} />
      <EditMemberModal member={editing} onClose={() => setEditing(null)} onSaved={() => members.reload()} />
      <MemberDetail member={viewing} onClose={() => setViewing(null)} onRenew={(m) => { setViewing(null); setRenewing(m); }} />
      <ConfirmDialog
        open={Boolean(toggling)}
        title={toggling?.accountStatus === "ACTIVE" ? "Deactivate this member?" : "Reactivate this member?"}
        message={
          toggling?.accountStatus === "ACTIVE"
            ? `${toggling?.fullName} will no longer be able to log in. Their subscriptions, payments and bookings are kept for the records.`
            : `${toggling?.fullName} will be able to log in again.`
        }
        confirmLabel={toggling?.accountStatus === "ACTIVE" ? "Deactivate" : "Reactivate"}
        danger={toggling?.accountStatus === "ACTIVE"}
        busy={busy}
        onConfirm={toggleStatus}
        onClose={() => setToggling(null)}
      />
    </div>
  );
}

function EditMemberModal({ member, onClose, onSaved }) {
  const toast = useToast();
  const { values, bind, reset, error, setError } = useForm({ fullName: "", email: "", phone: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (member) reset({ fullName: member.fullName, email: member.email, phone: member.phone || "" });
  }, [member, reset]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await userService.update(member.id, values);
      toast.success("Member updated.");
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={Boolean(member)} title="Edit member" onClose={busy ? undefined : onClose}>
      <form onSubmit={submit} noValidate className="form">
        <Field label="Full name" required>{(id) => <input id={id} {...bind("fullName")} maxLength={100} />}</Field>
        <Field label="Email (login)" required>{(id) => <input id={id} type="email" {...bind("email")} maxLength={150} />}</Field>
        <Field label="Phone">{(id) => <input id={id} {...bind("phone")} maxLength={20} inputMode="tel" />}</Field>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
        </div>
      </form>
    </Modal>
  );
}

function MemberDetail({ member, onClose, onRenew }) {
  const id = member?.id;
  const subs = useAsync(() => (id ? subscriptionService.list({ userId: id }) : []), [id]);
  const pays = useAsync(() => (id ? paymentService.list({ userId: id }) : []), [id]);
  const books = useAsync(() => (id ? bookingService.list({ userId: id }) : []), [id]);

  return (
    <Modal open={Boolean(member)} title={member?.fullName || ""} onClose={onClose} size="lg">
      {member && (
        <div className="detail">
          <dl className="detail-facts">
            <div><dt>Email</dt><dd>{member.email}</dd></div>
            <div><dt>Phone</dt><dd>{member.phone || "—"}</dd></div>
            <div><dt>Status</dt><dd><Badge status={member.accountStatus} /></dd></div>
            <div><dt>Member since</dt><dd>{formatDate(member.createdAt?.slice(0, 10), { weekday: false, year: true })}</dd></div>
          </dl>

          <section>
            <header className="panel-head">
              <h3>Subscriptions</h3>
              {member.accountStatus === "ACTIVE" && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onRenew(member)}>Renew</button>
              )}
            </header>
            {subs.loading ? <p className="muted">Loading…</p> : subs.data?.length ? (
              <table className="table table-compact">
                <thead><tr><th>Plan</th><th>Start</th><th>End</th><th>Status</th></tr></thead>
                <tbody>
                  {subs.data.map((s) => (
                    <tr key={s.id}>
                      <td>{s.planName}</td>
                      <td>{formatDate(s.startDate, { weekday: false, year: true })}</td>
                      <td>{formatDate(s.endDate, { weekday: false, year: true })}</td>
                      <td><Badge status={s.status === "CANCELLED" ? "CANCELLED" : s.isCurrentlyValid ? "ACTIVE" : "EXPIRED"} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="muted">No subscriptions.</p>}
          </section>

          <section>
            <header className="panel-head"><h3>Payments</h3></header>
            {pays.loading ? <p className="muted">Loading…</p> : pays.data?.length ? (
              <table className="table table-compact">
                <thead><tr><th>Date</th><th>Plan</th><th>Amount</th><th>Status</th></tr></thead>
                <tbody>
                  {pays.data.map((p) => (
                    <tr key={p.id}>
                      <td>{formatDate(p.paymentDate, { weekday: false, year: true })}</td>
                      <td>{p.planName}</td>
                      <td>{formatMoney(p.amount)}</td>
                      <td><Badge status={p.paymentStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="muted">No payments.</p>}
          </section>

          <section>
            <header className="panel-head"><h3>Bookings</h3></header>
            {books.loading ? <p className="muted">Loading…</p> : books.data?.length ? (
              <table className="table table-compact">
                <thead><tr><th>Class</th><th>When</th><th>Booked on</th><th>Status</th></tr></thead>
                <tbody>
                  {books.data.slice(0, 10).map((b) => (
                    <tr key={b.id}>
                      <td>{b.className}</td>
                      <td>{formatDate(b.classDate)} · {formatTime(b.startTime)}</td>
                      <td className="muted">{formatDateTime(b.bookingDate)}</td>
                      <td><Badge status={b.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="muted">No bookings.</p>}
          </section>
        </div>
      )}
    </Modal>
  );
}
