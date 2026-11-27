import { useMemo, useState } from "react";
import { useAsync } from "../../../hooks/useAsync.js";
import { paymentService } from "../../../services/paymentService.js";
import { PageLoader } from "../../../components/common/Loading.jsx";
import EmptyState, { ErrorState } from "../../../components/common/EmptyState.jsx";
import Badge from "../../../components/common/Badge.jsx";
import SearchBox, { matches } from "../components/SearchBox.jsx";
import { formatDate, formatMoney, formatDateTime } from "../../../utils/format.js";

export default function PaymentsPage() {
  const { data, loading, error, reload } = useAsync(() => paymentService.list(), []);
  const [q, setQ] = useState("");

  const rows = useMemo(() => (data || []).filter((p) => matches(q, p.userName, p.planName, p.id, p.subscriptionId)), [data, q]);
  const total = rows.filter((p) => p.paymentStatus === "PAID").reduce((sum, p) => sum + Number(p.amount), 0);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  return (
    <div className="page-dash">
      <header className="dash-head dash-head-row">
        <div>
          <h1>Payments</h1>
          <p className="muted">
            Read-only ledger of in-person payments. New payments are recorded when you create a member or renew a subscription.
          </p>
        </div>
        <div className="stat stat-inline">
          <span className="stat-value">{formatMoney(total)}</span>
          <span className="stat-label">{q ? "in matching rows" : "received in total"}</span>
        </div>
      </header>

      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Search by member, plan or ID" />
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No payments recorded" />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>#</th><th>Date</th><th>Member</th><th>Plan</th><th>Subscription</th><th>Amount</th><th>Status</th><th>Recorded</th></tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className="muted">{p.id}</td>
                  <td>{formatDate(p.paymentDate, { weekday: false, year: true })}</td>
                  <td><strong>{p.userName}</strong></td>
                  <td>{p.planName}</td>
                  <td className="muted">#{p.subscriptionId}</td>
                  <td><strong>{formatMoney(p.amount)}</strong></td>
                  <td><Badge status={p.paymentStatus} /></td>
                  <td className="muted">{formatDateTime(p.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
