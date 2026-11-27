import { useAsync } from "../../../hooks/useAsync.js";
import { subscriptionService } from "../../../services/subscriptionService.js";
import { PageLoader } from "../../../components/common/Loading.jsx";
import EmptyState, { ErrorState } from "../../../components/common/EmptyState.jsx";
import Badge from "../../../components/common/Badge.jsx";
import { daysUntil, formatDate, formatLongDate, formatMoney } from "../../../utils/format.js";
import { currentSubscription } from "./MemberDashboard.jsx";

function displayStatus(s) {
  if (s.status === "CANCELLED") return "CANCELLED";
  if (s.isCurrentlyValid) return "ACTIVE";
  return daysUntil(s.startDate) > 0 ? "SCHEDULED" : "EXPIRED";
}

export default function MySubscriptionPage() {
  const { data, loading, error, reload } = useAsync(() => subscriptionService.mine(), []);
  if (loading) return <PageLoader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const current = currentSubscription(data);
  const daysLeft = current ? daysUntil(current.endDate) : null;

  return (
    <div className="page-dash">
      <header className="dash-head">
        <h1>My subscription</h1>
        <p className="muted">Renewals and new plans are handled at the reception desk, payment in person.</p>
      </header>

      {current ? (
        <section className="membership-card is-active membership-wide">
          <div className="membership-top">
            <span className="membership-label">Current plan</span>
            <Badge status="ACTIVE" />
          </div>
          <h2>{current.planName}</h2>
          <dl className="membership-facts membership-facts-4">
            <div><dt>Started</dt><dd>{formatLongDate(current.startDate)}</dd></div>
            <div><dt>Valid until</dt><dd>{formatLongDate(current.endDate)}</dd></div>
            <div><dt>Days left</dt><dd>{daysLeft}</dd></div>
            <div><dt>Paid</dt><dd>{formatMoney(current.planPrice)}</dd></div>
          </dl>
          {daysLeft <= 7 && (
            <p className="membership-note">
              Your plan ends soon. Renew at the reception desk to keep booking classes without a gap.
            </p>
          )}
        </section>
      ) : (
        <div className="alert alert-warn">
          <strong>No active subscription.</strong> Your account stays open, but class booking is paused until you
          renew at the reception desk.
        </div>
      )}

      <section className="panel">
        <header className="panel-head">
          <h2>History</h2>
        </header>
        {data.length === 0 ? (
          <EmptyState title="No subscriptions yet" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Plan</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Price</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.planName}</strong></td>
                    <td>{formatDate(s.startDate, { year: true })}</td>
                    <td>{formatDate(s.endDate, { year: true })}</td>
                    <td>{formatMoney(s.planPrice)}</td>
                    <td><Badge status={displayStatus(s)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
