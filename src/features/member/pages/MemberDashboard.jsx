import { Link } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext.jsx";
import { useAsync } from "../../../hooks/useAsync.js";
import { subscriptionService } from "../../../services/subscriptionService.js";
import { bookingService } from "../../../services/bookingService.js";
import { PageLoader } from "../../../components/common/Loading.jsx";
import { ErrorState } from "../../../components/common/EmptyState.jsx";
import Badge from "../../../components/common/Badge.jsx";
import { daysUntil, formatLongDate, formatTime, relativeDay, todayISO } from "../../../utils/format.js";
import { Icon } from "../../../components/common/Icons.jsx";

export function currentSubscription(subs = []) {
  return subs.find((s) => s.isCurrentlyValid) || null;
}

export function upcomingBookings(bookings = []) {
  const today = todayISO();
  return bookings
    .filter((b) => b.status === "BOOKED" && b.classStatus === "SCHEDULED" && b.classDate >= today)
    .sort((a, b) => (a.classDate + a.startTime).localeCompare(b.classDate + b.startTime));
}

export default function MemberDashboard() {
  const { user } = useAuth();
  const subs = useAsync(() => subscriptionService.mine(), []);
  const bookings = useAsync(() => bookingService.mine(), []);

  if (subs.loading || bookings.loading) return <PageLoader />;
  if (subs.error) return <ErrorState error={subs.error} onRetry={subs.reload} />;
  if (bookings.error) return <ErrorState error={bookings.error} onRetry={bookings.reload} />;

  const current = currentSubscription(subs.data);
  const latest = subs.data?.[0];
  const upcoming = upcomingBookings(bookings.data);
  const daysLeft = current ? daysUntil(current.endDate) : null;
  const firstName = user?.fullName?.split(" ")[0] || "there";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="page-dash">
      <header className="dash-head">
        <h1>
          {greeting}, {firstName}.
        </h1>
        <p className="muted">
          {current
            ? `Your ${current.planName} membership is active${daysLeft === 0 ? " until tonight" : ` for ${daysLeft} more ${daysLeft === 1 ? "day" : "days"}`}.`
            : "You don't have an active subscription right now."}
        </p>
      </header>

      <div className="dash-grid">
        <section className={`membership-card ${current ? "is-active" : "is-expired"}`}>
          <div className="membership-top">
            <span className="membership-label">Membership</span>
            <Badge status={current ? "ACTIVE" : latest?.status === "CANCELLED" ? "CANCELLED" : "EXPIRED"} />
          </div>
          <h2>{current ? current.planName : latest ? latest.planName : "No plan"}</h2>
          {current ? (
            <dl className="membership-facts">
              <div>
                <dt>Valid until</dt>
                <dd>{formatLongDate(current.endDate)}</dd>
              </div>
              <div>
                <dt>Days left</dt>
                <dd>{daysLeft}</dd>
              </div>
            </dl>
          ) : (
            <p className="membership-note">
              {latest
                ? `Your last plan ended on ${formatLongDate(latest.endDate)}. Renew at the reception desk to book classes again.`
                : "Visit the reception desk to start a plan."}
            </p>
          )}
          <Link to="/member/subscription" className="membership-link">
            Subscription details <Icon.Arrow />
          </Link>
        </section>

        <section className="panel">
          <header className="panel-head">
            <h2>Upcoming bookings</h2>
            <Link to="/member/bookings" className="link-arrow">All bookings</Link>
          </header>
          {upcoming.length === 0 ? (
            <div className="panel-empty">
              <p>Nothing booked yet.</p>
              <Link to="/member/classes" className="btn btn-primary">Browse classes</Link>
            </div>
          ) : (
            <ul className="mini-list">
              {upcoming.slice(0, 5).map((b) => (
                <li key={b.id}>
                  <span className="mini-when">
                    <strong>{relativeDay(b.classDate)}</strong>
                    <span>{formatTime(b.startTime)}</span>
                  </span>
                  <span className="mini-what">
                    <strong>{b.className}</strong>
                    <span>{b.trainerName}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="quick-actions">
        <Link to="/member/classes" className="quick">
          <Icon.Calendar />
          <span>
            <strong>Book a class</strong>
            <small>See what's on this week</small>
          </span>
        </Link>
        <Link to="/member/bookings" className="quick">
          <Icon.Booking />
          <span>
            <strong>My bookings</strong>
            <small>Upcoming and past sessions</small>
          </span>
        </Link>
        <Link to="/member/profile" className="quick">
          <Icon.User />
          <span>
            <strong>My profile</strong>
            <small>Contact details and password</small>
          </span>
        </Link>
      </section>
    </div>
  );
}
