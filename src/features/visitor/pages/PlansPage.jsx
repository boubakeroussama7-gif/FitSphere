import { Link } from "react-router-dom";
import { useAsync } from "../../../hooks/useAsync.js";
import { planService } from "../../../services/planService.js";
import { PageLoader } from "../../../components/common/Loading.jsx";
import EmptyState, { ErrorState } from "../../../components/common/EmptyState.jsx";
import { formatMoney, pluralize } from "../../../utils/format.js";

export default function PlansPage() {
  const { data, loading, error, reload } = useAsync(() => planService.list(), []);

  return (
    <div className="container page">
      <header className="page-head">
        <h1>Membership plans</h1>
        <p>
          All plans include the gym floor and every scheduled class. Payment is made in person at the
          reception desk; your account is created on the spot.
        </p>
      </header>
      {loading && <PageLoader />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && data.length === 0 && <EmptyState title="No plans available right now" />}
      {data && data.length > 0 && (
        <div className="plan-grid plan-grid-page">
          {data.map((p) => (
            <article key={p.id} className="plan plan-tall">
              <h2>{p.name}</h2>
              <p className="plan-price">
                <strong>{Number(p.price).toFixed(0)}</strong>
                <span>TND · {pluralize(p.durationMonths, "month")}</span>
              </p>
              <p className="plan-per">≈ {formatMoney(p.price / p.durationMonths)} per month</p>
              <p className="plan-desc">{p.description}</p>
              <ul className="plan-includes">
                <li>Gym floor access during opening hours</li>
                <li>Unlimited class bookings while valid</li>
                <li>Valid {pluralize(p.durationMonths, "calendar month")} from the start date</li>
              </ul>
            </article>
          ))}
        </div>
      )}
      <aside className="notice">
        <h3>How to join</h3>
        <p>
          Come to the reception desk (Sports Complex, Building C) with your student or staff card. Pay for the
          plan you want, and the team will create your account and give you a login right away. Renewals work
          the same way, so your history stays in one place.
        </p>
        <Link to="/trainers" className="link-arrow">Meet the trainers</Link>
      </aside>
    </div>
  );
}
