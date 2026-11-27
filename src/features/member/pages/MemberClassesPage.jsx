import { useState } from "react";
import { Link } from "react-router-dom";
import { useAsync } from "../../../hooks/useAsync.js";
import { classService } from "../../../services/classService.js";
import { bookingService } from "../../../services/bookingService.js";
import { subscriptionService } from "../../../services/subscriptionService.js";
import Schedule from "../../../components/common/Schedule.jsx";
import { PageLoader } from "../../../components/common/Loading.jsx";
import EmptyState, { ErrorState } from "../../../components/common/EmptyState.jsx";
import { ConfirmDialog } from "../../../components/common/Modal.jsx";
import { useToast } from "../../../context/ToastContext.jsx";
import { currentSubscription } from "./MemberDashboard.jsx";

export default function MemberClassesPage() {
  const toast = useToast();
  const classes = useAsync(() => classService.list(), []);
  const bookings = useAsync(() => bookingService.mine(), []);
  const subs = useAsync(() => subscriptionService.mine(), []);
  const [busyId, setBusyId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);

  if (classes.loading || bookings.loading || subs.loading) return <PageLoader label="Loading the schedule…" />;
  if (classes.error) return <ErrorState error={classes.error} onRetry={classes.reload} />;
  if (bookings.error) return <ErrorState error={bookings.error} onRetry={bookings.reload} />;
  if (subs.error) return <ErrorState error={subs.error} onRetry={subs.reload} />;

  const hasSubscription = Boolean(currentSubscription(subs.data));
  const activeByClass = new Map(
    (bookings.data || []).filter((b) => b.status === "BOOKED").map((b) => [b.classId, b])
  );

  async function book(cls) {
    setBusyId(cls.id);
    try {
      await bookingService.book(cls.id);
      toast.success(`Booked: ${cls.name}.`);
      await Promise.all([bookings.reload(), classes.reload()]);
    } catch (err) {
      toast.error(err.message);
      if (["CLASS_FULL", "CLASS_NOT_BOOKABLE", "DUPLICATE_BOOKING"].includes(err.code)) {
        classes.reload();
        bookings.reload();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function cancel() {
    const b = cancelTarget;
    setBusyId(b.classId);
    try {
      await bookingService.cancel(b.id);
      toast.success(`Cancelled: ${b.className}. The seat is free again.`);
      setCancelTarget(null);
      await Promise.all([bookings.reload(), classes.reload()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function renderAction(cls) {
    const mine = activeByClass.get(cls.id);
    const busy = busyId === cls.id;
    if (mine) {
      return (
        <div className="session-booked">
          <span className="booked-tag">Booked</span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setCancelTarget(mine)}>
            Cancel
          </button>
        </div>
      );
    }
    const full = cls.activeBookingsCount >= cls.capacity;
    if (!cls.isBookable) return <span className="muted small">Not open</span>;
    if (full) return <span className="muted small">Waitlist not available</span>;
    return (
      <button
        type="button"
        className="btn btn-primary btn-sm"
        disabled={busy || !hasSubscription}
        title={hasSubscription ? "" : "Active subscription required"}
        onClick={() => book(cls)}
      >
        {busy ? "Booking…" : "Book seat"}
      </button>
    );
  }

  return (
    <div className="page-dash">
      <header className="dash-head">
        <h1>Classes</h1>
        <p className="muted">Book a seat in any upcoming session. Cancel any time before it starts.</p>
      </header>

      {!hasSubscription && (
        <div className="alert alert-warn" role="status">
          <strong>Your subscription isn't active.</strong> You can browse the schedule, but booking needs a
          valid plan — renew at the reception desk. <Link to="/member/subscription">View my subscription</Link>
        </div>
      )}

      {classes.data.length === 0 ? (
        <EmptyState title="No upcoming classes">New sessions are added every week — check back soon.</EmptyState>
      ) : (
        <Schedule classes={classes.data} renderAction={renderAction} />
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel this booking?"
        message={cancelTarget ? `You'll give up your seat in ${cancelTarget.className}. You can book again later if seats remain.` : ""}
        confirmLabel="Cancel booking"
        danger
        busy={busyId !== null}
        onConfirm={cancel}
        onClose={() => setCancelTarget(null)}
      />
    </div>
  );
}
