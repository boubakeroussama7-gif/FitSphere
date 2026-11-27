import { useEffect, useMemo, useState } from "react";
import { useAsync } from "../../../hooks/useAsync.js";
import { useForm } from "../../../hooks/useForm.js";
import { classService } from "../../../services/classService.js";
import { trainerService } from "../../../services/trainerService.js";
import { bookingService } from "../../../services/bookingService.js";
import { useToast } from "../../../context/ToastContext.jsx";
import { PageLoader } from "../../../components/common/Loading.jsx";
import EmptyState, { ErrorState } from "../../../components/common/EmptyState.jsx";
import Badge from "../../../components/common/Badge.jsx";
import Field from "../../../components/common/Field.jsx";
import Modal, { ConfirmDialog } from "../../../components/common/Modal.jsx";
import SeatsMeter from "../../../components/common/SeatsMeter.jsx";
import SearchBox, { matches } from "../components/SearchBox.jsx";
import { formatDate, formatDateTime, formatTime, todayISO, initials } from "../../../utils/format.js";

const EMPTY = { name: "", description: "", trainerId: "", classDate: todayISO(), startTime: "18:00", endTime: "19:00", capacity: "15" };

export default function ClassesAdminPage() {
  const toast = useToast();
  const [view, setView] = useState("upcoming"); // upcoming | past | all
  const classes = useAsync(
    () => classService.list(view === "upcoming" ? { status: "ALL" } : { status: "ALL", includePast: true }),
    [view]
  );
  const trainers = useAsync(() => trainerService.list({ all: true }), []);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState(null);
  const [roster, setRoster] = useState(null);
  const [action, setAction] = useState(null); // { cls, type: "cancel" | "complete" }
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => {
    const today = todayISO();
    return (classes.data || []).filter((c) => {
      if (view === "past" && c.classDate >= today) return false;
      return matches(q, c.name, c.trainerName);
    });
  }, [classes.data, q, view]);

  async function runAction() {
    const { cls, type } = action;
    setBusy(true);
    try {
      if (type === "cancel") {
        await classService.cancel(cls.id);
        toast.success(`${cls.name} cancelled. Bookings are kept in history.`);
      } else {
        await classService.complete(cls.id);
        toast.success(`${cls.name} marked as completed.`);
      }
      setAction(null);
      classes.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (classes.loading || trainers.loading) return <PageLoader />;
  if (classes.error) return <ErrorState error={classes.error} onRetry={classes.reload} />;

  return (
    <div className="page-dash">
      <header className="dash-head dash-head-row">
        <div>
          <h1>Classes</h1>
          <p className="muted">Schedule sessions, assign trainers and set capacities. Past sessions close for booking automatically.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>Schedule a class</button>
      </header>

      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Search by class or trainer" />
        <div className="segmented" role="group" aria-label="Period">
          {[["upcoming", "Upcoming"], ["past", "Past"], ["all", "All"]].map(([k, label]) => (
            <button key={k} type="button" className={view === k ? "is-active" : ""} onClick={() => setView(k)}>{label}</button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No classes here">{view === "upcoming" ? "Schedule a class to see it on the public site." : "Nothing in this period."}</EmptyState>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>When</th><th>Class</th><th>Trainer</th><th>Seats</th><th>Status</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className={c.status !== "SCHEDULED" ? "row-muted" : ""}>
                  <td>
                    <strong>{formatDate(c.classDate)}</strong>
                    <br />
                    <small className="muted">{formatTime(c.startTime)}–{formatTime(c.endTime)}</small>
                  </td>
                  <td>
                    <strong>{c.name}</strong>
                    {c.description && <><br /><small className="muted">{c.description}</small></>}
                  </td>
                  <td>{c.trainerName}</td>
                  <td>
                    <button type="button" className="link-btn" onClick={() => setRoster(c)} title="View roster">
                      {c.activeBookingsCount} / {c.capacity}
                    </button>
                    <SeatsMeter capacity={c.capacity} booked={c.activeBookingsCount} />
                  </td>
                  <td><Badge status={c.status} /></td>
                  <td className="td-actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRoster(c)}>Roster</button>
                    {c.status === "SCHEDULED" && (
                      <>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(c)}>Edit</button>
                        {!c.isBookable && (
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAction({ cls: c, type: "complete" })}>Complete</button>
                        )}
                        <button type="button" className="btn btn-ghost-danger btn-sm" onClick={() => setAction({ cls: c, type: "cancel" })}>Cancel</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ClassModal cls={editing} trainers={trainers.data || []} onClose={() => setEditing(null)} onSaved={() => classes.reload()} />
      <RosterModal cls={roster} onClose={() => setRoster(null)} onChanged={() => classes.reload()} />
      <ConfirmDialog
        open={Boolean(action)}
        title={action?.type === "cancel" ? "Cancel this class?" : "Mark this class as completed?"}
        message={
          action?.type === "cancel"
            ? `${action?.cls.name} on ${formatDate(action?.cls.classDate)} will be cancelled. ${action?.cls.activeBookingsCount || "No"} member booking${action?.cls.activeBookingsCount === 1 ? "" : "s"} will be kept in history but the seats are released.`
            : `${action?.cls.name} will be archived as completed. This cannot be undone.`
        }
        confirmLabel={action?.type === "cancel" ? "Cancel class" : "Mark completed"}
        danger={action?.type === "cancel"}
        busy={busy}
        onConfirm={runAction}
        onClose={() => setAction(null)}
      />
    </div>
  );
}

function ClassModal({ cls, trainers, onClose, onSaved }) {
  const toast = useToast();
  const isNew = cls === "new";
  const { values, bind, reset, error, setError } = useForm(EMPTY);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (cls) {
      reset(
        isNew
          ? { ...EMPTY, classDate: todayISO() }
          : { name: cls.name, description: cls.description || "", trainerId: String(cls.trainerId), classDate: cls.classDate, startTime: formatTime(cls.startTime), endTime: formatTime(cls.endTime), capacity: String(cls.capacity) }
      );
    }
  }, [cls, isNew, reset]);

  const selectable = trainers.filter((t) => t.isActive || (!isNew && cls && t.id === cls.trainerId));

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!values.trainerId) return setError("Choose a trainer.");
    setBusy(true);
    const payload = { ...values, trainerId: Number(values.trainerId), capacity: Number(values.capacity) };
    try {
      if (isNew) {
        await classService.create(payload);
        toast.success("Class scheduled.");
      } else {
        await classService.update(cls.id, payload);
        toast.success("Class updated.");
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
    <Modal open={Boolean(cls)} title={isNew ? "Schedule a class" : "Edit class"} onClose={busy ? undefined : onClose}>
      <form onSubmit={submit} noValidate className="form">
        <Field label="Class name" required>{(id) => <input id={id} {...bind("name")} maxLength={100} autoFocus />}</Field>
        <Field label="Description">{(id) => <textarea id={id} rows={2} {...bind("description")} maxLength={2000} />}</Field>
        <Field label="Trainer" required>
          {(id) => (
            <select id={id} {...bind("trainerId")}>
              <option value="">Choose a trainer…</option>
              {selectable.map((t) => (
                <option key={t.id} value={t.id}>{t.fullName} — {t.specialization}{t.isActive ? "" : " (inactive)"}</option>
              ))}
            </select>
          )}
        </Field>
        <div className="form-row form-row-3">
          <Field label="Date" required>{(id) => <input id={id} type="date" min={todayISO()} {...bind("classDate")} />}</Field>
          <Field label="Starts" required>{(id) => <input id={id} type="time" {...bind("startTime")} />}</Field>
          <Field label="Ends" required>{(id) => <input id={id} type="time" {...bind("endTime")} />}</Field>
        </div>
        <Field label="Capacity" required hint={!isNew && cls ? `${cls.activeBookingsCount} seats are already booked.` : "Maximum number of members."}>
          {(id) => <input id={id} type="number" min="1" step="1" {...bind("capacity")} />}
        </Field>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : isNew ? "Schedule class" : "Save changes"}</button>
        </div>
      </form>
    </Modal>
  );
}

function RosterModal({ cls, onClose, onChanged }) {
  const toast = useToast();
  const id = cls?.id;
  const bookings = useAsync(() => (id ? bookingService.list({ classId: id }) : []), [id]);
  const [cancelling, setCancelling] = useState(null);
  const [busy, setBusy] = useState(false);

  async function cancel() {
    setBusy(true);
    try {
      await bookingService.cancel(cancelling.id);
      toast.success(`Seat released for ${cancelling.userName}.`);
      setCancelling(null);
      bookings.reload();
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  const active = (bookings.data || []).filter((b) => b.status === "BOOKED");
  const cancelled = (bookings.data || []).filter((b) => b.status === "CANCELLED");

  return (
    <Modal open={Boolean(cls)} title={cls ? `${cls.name} — ${formatDate(cls.classDate)} ${formatTime(cls.startTime)}` : ""} onClose={onClose} size="lg">
      {cls && (
        <div className="detail">
          <dl className="detail-facts">
            <div><dt>Trainer</dt><dd>{cls.trainerName}</dd></div>
            <div><dt>Seats</dt><dd>{cls.activeBookingsCount} booked of {cls.capacity}</dd></div>
            <div><dt>Status</dt><dd><Badge status={cls.status} /></dd></div>
          </dl>
          <section>
            <header className="panel-head"><h3>Attending ({active.length})</h3></header>
            {bookings.loading ? <p className="muted">Loading…</p> : active.length === 0 ? <p className="muted">No one has booked yet.</p> : (
              <ul className="roster">
                {active.map((b) => (
                  <li key={b.id}>
                    <span className="avatar" aria-hidden="true">{initials(b.userName)}</span>
                    <span className="mini-what"><strong>{b.userName}</strong><span>{b.userEmail} · booked {formatDateTime(b.bookingDate)}</span></span>
                    <button type="button" className="btn btn-ghost-danger btn-sm" onClick={() => setCancelling(b)}>Release seat</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {cancelled.length > 0 && (
            <section>
              <header className="panel-head"><h3>Cancelled ({cancelled.length})</h3></header>
              <ul className="roster roster-muted">
                {cancelled.map((b) => (
                  <li key={b.id}>
                    <span className="avatar" aria-hidden="true">{initials(b.userName)}</span>
                    <span className="mini-what"><strong>{b.userName}</strong><span>booked {formatDateTime(b.bookingDate)}</span></span>
                    <Badge status="CANCELLED" />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      <ConfirmDialog
        open={Boolean(cancelling)}
        title="Release this seat?"
        message={cancelling ? `${cancelling.userName}'s booking will be cancelled and the seat becomes available.` : ""}
        confirmLabel="Release seat"
        danger
        busy={busy}
        onConfirm={cancel}
        onClose={() => setCancelling(null)}
      />
    </Modal>
  );
}
