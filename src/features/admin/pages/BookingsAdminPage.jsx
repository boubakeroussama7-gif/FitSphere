import { useMemo, useState } from "react";
import { useAsync } from "../../../hooks/useAsync.js";
import { bookingService } from "../../../services/bookingService.js";
import { classService } from "../../../services/classService.js";
import { useToast } from "../../../context/ToastContext.jsx";
import { PageLoader } from "../../../components/common/Loading.jsx";
import EmptyState, { ErrorState } from "../../../components/common/EmptyState.jsx";
import Badge from "../../../components/common/Badge.jsx";
import { ConfirmDialog } from "../../../components/common/Modal.jsx";
import SearchBox, { matches } from "../components/SearchBox.jsx";
import { formatDate, formatDateTime, formatTime } from "../../../utils/format.js";

export default function BookingsAdminPage() {
  const toast = useToast();
  const bookings = useAsync(() => bookingService.list(), []);
  const classes = useAsync(() => classService.list({ status: "ALL", includePast: true }), []);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("BOOKED");
  const [classId, setClassId] = useState("");
  const [cancelling, setCancelling] = useState(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(
    () =>
      (bookings.data || []).filter(
        (b) =>
          (status === "ALL" || b.status === status) &&
          (!classId || String(b.classId) === classId) &&
          matches(q, b.userName, b.userEmail, b.className, b.trainerName)
      ),
    [bookings.data, q, status, classId]
  );

  async function cancel() {
    setBusy(true);
    try {
      await bookingService.cancel(cancelling.id);
      toast.success(`Booking cancelled for ${cancelling.userName}.`);
      setCancelling(null);
      bookings.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (bookings.loading || classes.loading) return <PageLoader />;
  if (bookings.error) return <ErrorState error={bookings.error} onRetry={bookings.reload} />;

  const classOptions = (classes.data || []).slice().sort((a, b) => (b.classDate + b.startTime).localeCompare(a.classDate + a.startTime));

  return (
    <div className="page-dash">
      <header className="dash-head">
        <h1>Bookings</h1>
        <p className="muted">Every reservation across all classes. Cancelling here frees the seat immediately.</p>
      </header>

      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Search member, class or trainer" />
        <select value={classId} onChange={(e) => setClassId(e.target.value)} aria-label="Filter by class" className="select-inline">
          <option value="">All classes</option>
          {classOptions.map((c) => (
            <option key={c.id} value={c.id}>
              {formatDate(c.classDate, { weekday: false })} {formatTime(c.startTime)} — {c.name}
            </option>
          ))}
        </select>
        <div className="segmented" role="group" aria-label="Filter by status">
          {["BOOKED", "CANCELLED", "ALL"].map((s) => (
            <button key={s} type="button" className={status === s ? "is-active" : ""} onClick={() => setStatus(s)}>
              {s === "ALL" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No bookings match" />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Member</th><th>Class</th><th>When</th><th>Trainer</th><th>Booked on</th><th>Status</th><th aria-label="Actions" /></tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td>
                    <strong>{b.userName}</strong>
                    <br />
                    <small className="muted">{b.userEmail}</small>
                  </td>
                  <td>
                    {b.className}
                    {b.classStatus !== "SCHEDULED" && <> <Badge status={b.classStatus} /></>}
                  </td>
                  <td>{formatDate(b.classDate)} · {formatTime(b.startTime)}</td>
                  <td>{b.trainerName}</td>
                  <td className="muted">{formatDateTime(b.bookingDate)}</td>
                  <td><Badge status={b.status} /></td>
                  <td className="td-actions">
                    {b.status === "BOOKED" && (
                      <button type="button" className="btn btn-ghost-danger btn-sm" onClick={() => setCancelling(b)}>Cancel</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelling)}
        title="Cancel this booking?"
        message={cancelling ? `${cancelling.userName} will lose their seat in ${cancelling.className} on ${formatDate(cancelling.classDate)}.` : ""}
        confirmLabel="Cancel booking"
        danger
        busy={busy}
        onConfirm={cancel}
        onClose={() => setCancelling(null)}
      />
    </div>
  );
}
