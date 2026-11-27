import { useState } from "react";
import { Link } from "react-router-dom";
import { useAsync } from "../../../hooks/useAsync.js";
import { bookingService } from "../../../services/bookingService.js";
import { PageLoader } from "../../../components/common/Loading.jsx";
import EmptyState, { ErrorState } from "../../../components/common/EmptyState.jsx";
import Badge from "../../../components/common/Badge.jsx";
import { ConfirmDialog } from "../../../components/common/Modal.jsx";
import { useToast } from "../../../context/ToastContext.jsx";
import { formatDate, formatDateTime, formatTime, todayISO } from "../../../utils/format.js";

export default function MyBookingsPage() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => bookingService.mine(), []);
  const [tab, setTab] = useState("upcoming");
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const today = todayISO();
  const isUpcoming = (b) => b.status === "BOOKED" && b.classStatus === "SCHEDULED" && b.classDate >= today;
  const upcoming = data.filter(isUpcoming).sort((a, b) => (a.classDate + a.startTime).localeCompare(b.classDate + b.startTime));
  const history = data.filter((b) => !isUpcoming(b));
  const rows = tab === "upcoming" ? upcoming : history;

  async function cancel() {
    setBusy(true);
    try {
      await bookingService.cancel(target.id);
      toast.success(`Cancelled: ${target.className}.`);
      setTarget(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-dash">
      <header className="dash-head dash-head-row">
        <div>
          <h1>My bookings</h1>
          <p className="muted">Every booking you've made, including cancelled ones.</p>
        </div>
        <Link to="/member/classes" className="btn btn-primary">Book a class</Link>
      </header>

      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "upcoming"} className={tab === "upcoming" ? "is-active" : ""} onClick={() => setTab("upcoming")}>
          Upcoming <span className="tab-count">{upcoming.length}</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === "history"} className={tab === "history" ? "is-active" : ""} onClick={() => setTab("history")}>
          History <span className="tab-count">{history.length}</span>
        </button>
      </div>

      {rows.length === 0 ? (
        <EmptyState title={tab === "upcoming" ? "No upcoming bookings" : "No past bookings yet"}>
          {tab === "upcoming" ? "Pick a session from the schedule and reserve your seat." : "Sessions you attended or cancelled will show up here."}
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Class</th>
                <th>When</th>
                <th>Trainer</th>
                <th>Booked on</th>
                <th>Status</th>
                {tab === "upcoming" && <th aria-label="Actions" />}
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td><strong>{b.className}</strong></td>
                  <td>
                    {formatDate(b.classDate)} · {formatTime(b.startTime)}–{formatTime(b.endTime)}
                  </td>
                  <td>{b.trainerName}</td>
                  <td className="muted">{formatDateTime(b.bookingDate)}</td>
                  <td>
                    <Badge status={b.status === "BOOKED" && b.classStatus !== "SCHEDULED" ? b.classStatus : b.status} />
                  </td>
                  {tab === "upcoming" && (
                    <td className="td-actions">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTarget(b)}>
                        Cancel
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(target)}
        title="Cancel this booking?"
        message={target ? `You'll give up your seat in ${target.className} on ${formatDate(target.classDate)}.` : ""}
        confirmLabel="Cancel booking"
        danger
        busy={busy}
        onConfirm={cancel}
        onClose={() => setTarget(null)}
      />
    </div>
  );
}
