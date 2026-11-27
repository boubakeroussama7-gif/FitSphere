import { useEffect, useState } from "react";
import Modal from "../../../components/common/Modal.jsx";
import Field from "../../../components/common/Field.jsx";
import { useForm } from "../../../hooks/useForm.js";
import { userService } from "../../../services/userService.js";
import { useToast } from "../../../context/ToastContext.jsx";
import { formatMoney, pluralize, todayISO } from "../../../utils/format.js";

const EMPTY = {
  fullName: "",
  email: "",
  phone: "",
  password: "",
  planId: "",
  startDate: todayISO(),
  amount: "",
  paymentDate: todayISO(),
};

/** The unified 3-in-1 workflow: account + initial subscription + payment. */
export default function MemberCreateModal({ open, plans, onClose, onCreated }) {
  const toast = useToast();
  const { values, bind, setField, reset, error, setError } = useForm(EMPTY);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) reset({ ...EMPTY, startDate: todayISO(), paymentDate: todayISO() });
  }, [open, reset]);

  const plan = plans.find((p) => String(p.id) === String(values.planId));

  function choosePlan(e) {
    const id = e.target.value;
    setField("planId", id);
    const p = plans.find((x) => String(x.id) === id);
    if (p) setField("amount", String(p.price));
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    for (const [k, label] of Object.entries({ fullName: "Full name", email: "Email", phone: "Phone", password: "Password", planId: "Plan", startDate: "Start date", amount: "Amount", paymentDate: "Payment date" })) {
      if (!String(values[k]).trim()) return setError(`${label} is required — the initial subscription and payment are mandatory.`);
    }
    setBusy(true);
    try {
      const result = await userService.createMember({
        ...values,
        planId: Number(values.planId),
        amount: Number(values.amount),
      });
      toast.success(`${result.user.fullName} is now a member. Subscription valid until ${result.subscription.endDate}.`);
      onCreated(result);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title="New member" onClose={busy ? undefined : onClose} size="lg">
      <form onSubmit={submit} noValidate className="form">
        <p className="form-intro">
          Record the payment you've just received and create the account in one go. Give the member the
          email and password you enter here — they can log in immediately.
        </p>
        <fieldset>
          <legend>Account</legend>
          <div className="form-row">
            <Field label="Full name" required>{(id) => <input id={id} {...bind("fullName")} maxLength={100} autoFocus />}</Field>
            <Field label="Email (login)" required>{(id) => <input id={id} type="email" {...bind("email")} maxLength={150} />}</Field>
          </div>
          <div className="form-row">
            <Field label="Phone" required>{(id) => <input id={id} {...bind("phone")} maxLength={20} inputMode="tel" />}</Field>
            <Field label="Initial password" required hint="At least 6 characters, no spaces. The member can change it later.">
              {(id) => <input id={id} type="text" autoComplete="off" {...bind("password")} />}
            </Field>
          </div>
        </fieldset>
        <fieldset>
          <legend>Initial subscription</legend>
          <div className="form-row">
            <Field label="Plan" required>
              {(id) => (
                <select id={id} value={values.planId} onChange={choosePlan}>
                  <option value="">Choose a plan…</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {pluralize(p.durationMonths, "month")} — {formatMoney(p.price)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Start date" required>{(id) => <input id={id} type="date" {...bind("startDate")} />}</Field>
          </div>
        </fieldset>
        <fieldset>
          <legend>Payment received</legend>
          <div className="form-row">
            <Field label="Amount (TND)" required hint={plan ? `Plan price: ${formatMoney(plan.price)}` : ""}>
              {(id) => <input id={id} type="number" min="0" step="0.01" {...bind("amount")} />}
            </Field>
            <Field label="Payment date" required>{(id) => <input id={id} type="date" {...bind("paymentDate")} />}</Field>
          </div>
        </fieldset>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Creating…" : "Create member"}</button>
        </div>
      </form>
    </Modal>
  );
}
