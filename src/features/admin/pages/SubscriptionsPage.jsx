import { useMemo, useState } from "react";
import { useAsync } from "../../../hooks/useAsync.js";
import { subscriptionService } from "../../../services/subscriptionService.js";
import { userService } from "../../../services/userService.js";
import { planService } from "../../../services/planService.js";
import { useToast } from "../../../context/ToastContext.jsx";
import { PageLoader } from "../../../components/common/Loading.jsx";
import EmptyState, { ErrorState } from "../../../components/common/EmptyState.jsx";
import Badge from "../../../components/common/Badge.jsx";
import { ConfirmDialog } from "../../../components/common/Modal.jsx";
import SearchBox, { matches } from "../components/SearchBox.jsx";
import RenewModal from "../components/RenewModal.jsx";
import { daysUntil, formatDate, formatMoney } from "../../../utils/format.js";

function effectiveStatus(s) {
  if (s.status === "CANCELLED") return "CANCELLED";
  if (s.isCurrentlyValid) return "ACTIVE";
  return daysUntil(s.startDate) > 0 ? "SCHEDULED" : "EXPIRED";
}

export default function SubscriptionsPage() {
  const toast = useToast();
  const subs = useAsync(() => subscriptionService.list(), []);
  const members = useAsync(() => userService.list({ role: "MEMBER" }), []);
  const plans = useAsync(() => planService.list(), []);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [renewing, setRenewing] = useState(false);
  const [cancelling, setCancelling] = useState(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(
    () => (subs.data || []).filter((s) => (filter === "ALL" || effectiveStatus(s) === filter) && matches(q, s.userName, s.planName)),
    [subs.data, q, filter]
  );

  async function cancel() {
    setBusy(true);
    try {
      await subscriptionService.cancel(cancelling.id);
      toast.success("Subscription cancelled.");
      setCancelling(null);
      subs.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (subs.loading || members.loading || plans.loading) return <PageLoader />;
  if (subs.error) return <ErrorState error={subs.error} onRetry={subs.reload} />;

  return (
    <div className="page-dash">
      <header className="dash-head dash-head-row">
        <div>
          <h1>Subscriptions</h1>
          <p className="muted">{subs.data.filter((s) => s.isCurrentlyValid).length} currently valid of {subs.data.length} on record</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setRenewing(true)}>Record a renewal</button>
      </header>

      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Search by member or plan" />
        <div className="segmented" role="group" aria-label="Filter">
          {["ALL", "ACTIVE", "EXPIRED", "SCHEDULED", "CANCELLED"].map((s) => (
            <button key={s} type="button" className={filter === s ? "is-active" : ""} onClick={() => setFilter(s)}>
              {s === "ALL" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No subscriptions match" />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Member</th><th>Plan</th><th>Start</th><th>End</th><th>Price</th><th>Status</th><th aria-label="Actions" /></tr>
            </thead>
            <tbody>
              {rows.map((s) => {
                const st = effectiveStatus(s);
                return (
                  <tr key={s.id}>
                    <td><strong>{s.userName}</strong></td>
                    <td>{s.planName}</td>
                    <td>{formatDate(s.startDate, { weekday: false, year: true })}</td>
                    <td>
                      {formatDate(s.endDate, { weekday: false, year: true })}
                      {st === "ACTIVE" && <small className="muted"> · {daysUntil(s.endDate)} days left</small>}
                    </td>
                    <td>{formatMoney(s.planPrice)}</td>
                    <td><Badge status={st} /></td>
                    <td className="td-actions">
                      {s.status !== "CANCELLED" && (
                        <button type="button" className="btn btn-ghost-danger btn-sm" onClick={() => setCancelling(s)}>Cancel</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <RenewModal open={renewing} members={members.data || []} plans={plans.data || []} onClose={() => setRenewing(false)} onRenewed={() => subs.reload()} />
      <ConfirmDialog
        open={Boolean(cancelling)}
        title="Cancel this subscription?"
        message={cancelling ? `${cancelling.userName}'s ${cancelling.planName} subscription will be marked as cancelled and can no longer be used to book classes. The payment record is kept.` : ""}
        confirmLabel="Cancel subscription"
        danger
        busy={busy}
        onConfirm={cancel}
        onClose={() => setCancelling(null)}
      />
    </div>
  );
}
