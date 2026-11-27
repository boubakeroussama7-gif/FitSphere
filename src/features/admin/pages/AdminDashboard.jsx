import { useState } from "react";
import { Link } from "react-router-dom";
import { useAsync } from "../../../hooks/useAsync.js";
import { userService } from "../../../services/userService.js";
import { subscriptionService } from "../../../services/subscriptionService.js";
import { classService } from "../../../services/classService.js";
import { bookingService } from "../../../services/bookingService.js";
import { planService } from "../../../services/planService.js";
import { PageLoader } from "../../../components/common/Loading.jsx";
import { ErrorState } from "../../../components/common/EmptyState.jsx";
import StatCard from "../../../components/common/StatCard.jsx";
import SeatsMeter from "../../../components/common/SeatsMeter.jsx";
import MemberCreateModal from "../components/MemberCreateModal.jsx";
import { formatDate, formatTime, relativeDay, initials, daysUntil } from "../../../utils/format.js";

export default function AdminDashboard() {
  const members = useAsync(() => userService.list({ role: "MEMBER" }), []);
  const subs = useAsync(() => subscriptionService.list(), []);
  const classes = useAsync(() => classService.list(), []);
  const bookings = useAsync(() => bookingService.list({ status: "BOOKED" }), []);
  const plans = useAsync(() => planService.list(), []);
  const [creating, setCreating] = useState(false);

  const loading = members.loading || subs.loading || classes.loading || bookings.loading;
  const error = members.error || subs.error || classes.error || bookings.error;
  if (loading) return <PageLoader />;
  if (error) return <ErrorState error={error} onRetry={() => { members.reload(); subs.reload(); classes.reload(); bookings.reload(); }} />;

  const activeMembers = members.data.filter((m) => m.accountStatus === "ACTIVE");
  const validSubs = subs.data.filter((s) => s.isCurrentlyValid);
  const expiringSoon = validSubs.filter((s) => daysUntil(s.endDate) <= 7);
  const scheduled = classes.data.filter((c) => c.status === "SCHEDULED");
  const recentMembers = [...members.data].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")).slice(0, 5);
  const upcoming = scheduled.slice(0, 6);

  return (
    <div className="page-dash">
      <header className="dash-head dash-head-row">
        <div>
          <h1>Overview</h1>
          <p className="muted">{formatDate(new Date().toISOString().slice(0, 10), { year: true })}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>New member</button>
      </header>

      <div className="stats">
        <StatCard label="Active members" value={activeMembers.length} detail={`${members.data.length - activeMembers.length} inactive`} />
        <StatCard label="Valid subscriptions" value={validSubs.length} detail={expiringSoon.length ? `${expiringSoon.length} expiring within 7 days` : "None expiring this week"} tone={expiringSoon.length ? "warn" : undefined} />
        <StatCard label="Scheduled classes" value={scheduled.length} detail="upcoming sessions" />
        <StatCard label="Active bookings" value={bookings.data.length} detail="seats reserved" />
      </div>

      <div className="dash-grid dash-grid-wide">
        <section className="panel">
          <header className="panel-head">
            <h2>Upcoming classes</h2>
            <Link to="/admin/classes" className="link-arrow">Manage classes</Link>
          </header>
          {upcoming.length === 0 ? (
            <p className="panel-empty">No upcoming classes. <Link to="/admin/classes">Schedule one</Link>.</p>
          ) : (
            <ul className="mini-list">
              {upcoming.map((c) => (
                <li key={c.id}>
                  <span className="mini-when">
                    <strong>{relativeDay(c.classDate)}</strong>
                    <span>{formatTime(c.startTime)}</span>
                  </span>
                  <span className="mini-what">
                    <strong>{c.name}</strong>
                    <span>{c.trainerName}</span>
                  </span>
                  <span className="mini-side"><SeatsMeter capacity={c.capacity} booked={c.activeBookingsCount} /></span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <header className="panel-head">
            <h2>Recently added members</h2>
            <Link to="/admin/members" className="link-arrow">All members</Link>
          </header>
          {recentMembers.length === 0 ? (
            <p className="panel-empty">No members yet.</p>
          ) : (
            <ul className="mini-list">
              {recentMembers.map((m) => (
                <li key={m.id}>
                  <span className="avatar" aria-hidden="true">{initials(m.fullName)}</span>
                  <span className="mini-what">
                    <strong>{m.fullName}</strong>
                    <span>{m.email}</span>
                  </span>
                  <span className="mini-side muted">{formatDate(m.createdAt?.slice(0, 10), { weekday: false })}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {expiringSoon.length > 0 && (
        <section className="panel">
          <header className="panel-head">
            <h2>Expiring within 7 days</h2>
            <Link to="/admin/subscriptions" className="link-arrow">All subscriptions</Link>
          </header>
          <ul className="mini-list">
            {expiringSoon.map((s) => (
              <li key={s.id}>
                <span className="avatar" aria-hidden="true">{initials(s.userName)}</span>
                <span className="mini-what">
                  <strong>{s.userName}</strong>
                  <span>{s.planName}</span>
                </span>
                <span className="mini-side">ends {relativeDay(s.endDate)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <MemberCreateModal open={creating} plans={plans.data || []} onClose={() => setCreating(false)} onCreated={() => { members.reload(); subs.reload(); }} />
    </div>
  );
}
