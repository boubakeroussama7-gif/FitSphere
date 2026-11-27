import { useEffect, useState } from "react";
import Modal from "../../../components/common/Modal.jsx";
import Field from "../../../components/common/Field.jsx";
import { useForm } from "../../../hooks/useForm.js";
import { subscriptionService } from "../../../services/subscriptionService.js";
import { useToast } from "../../../context/ToastContext.jsx";
import { formatMoney, pluralize, todayISO } from "../../../utils/format.js";

/** Subscription renewal for an existing member: new subscription + payment, atomically. */
export default function RenewModal({ open, member, members = [], plans, onClose, onRenewed }) {
  const toast = useToast();
  const { values, bind, setField, reset, error, setError } = useForm({ userId: "", planId: "", startDate: todayISO(), amount: "", paymentDate: todayISO() });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) reset({ userId: member ? String(member.id) : "", planId: "", startDate: todayISO(), amount: "", paymentDate: todayISO() });
  }, [open, member, reset]);

  function choosePlan(e) {
    const id = e.target.value;
    setField("planId", id);
    const p = plans.find((x) => String(x.id) === id);
    if (p) setField("amount", String(p.price));
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!values.userId) return setError("Choose a member.");
    if (!values.planId) return setError("Choose a plan.");
    if (values.amount === "") return setError("Enter the amount received.");
    setBusy(true);
    try {
      const result = await subscriptionService.renew({
        userId: Number(values.userId),
        planId: Number(values.planId),
        startDate: values.startDate,
        amount: Number(values.amount),
        paymentDate: values.paymentDate,
      });
      toast.success(`Subscription renewed until ${result.subscription.endDate}.`);
      onRenewed(result);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title={member ? `Renew — ${member.fullName}` : "Renew a subscription"} onClose={busy ? undefined : onClose}>
      <form onSubmit={submit} noValidate className="form">
        {!member && (
          <Field label="Member" required>
            {(id) => (
              <select id={id} {...bind("userId")}>
                <option value="">Choose a member…</option>
                {members.filter((m) => m.accountStatus === "ACTIVE").map((m) => (
                  <option key={m.id} value={m.id}>{m.fullName} — {m.email}</option>
                ))}
              </select>
            )}
          </Field>
        )}
        <Field label="Plan" required>
          {(id) => (
            <select id={id} value={values.planId} onChange={choosePlan}>
              <option value="">Choose a plan…</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>{p.name} — {pluralize(p.durationMonths, "month")} — {formatMoney(p.price)}</option>
              ))}
            </select>
          )}
        </Field>
        <div className="form-row">
          <Field label="Start date" required hint="Usually the day after the current plan ends.">{(id) => <input id={id} type="date" {...bind("startDate")} />}</Field>
          <Field label="Payment date" required>{(id) => <input id={id} type="date" {...bind("paymentDate")} />}</Field>
        </div>
        <Field label="Amount received (TND)" required>{(id) => <input id={id} type="number" min="0" step="0.01" {...bind("amount")} />}</Field>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Record renewal"}</button>
        </div>
      </form>
    </Modal>
  );
}
