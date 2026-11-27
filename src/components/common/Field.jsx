import { useId } from "react";

/** Label + control + hint/error, with the input wired for accessibility. */
export default function Field({ label, hint, error, children, required, className = "" }) {
  const id = useId();
  const child = typeof children === "function" ? children(id) : children;
  return (
    <div className={`field ${error ? "field-invalid" : ""} ${className}`}>
      <label htmlFor={id} className="field-label">
        {label}
        {required && <span className="field-required"> *</span>}
      </label>
      {child}
      {error ? (
        <p className="field-error" role="alert">{error}</p>
      ) : hint ? (
        <p className="field-hint">{hint}</p>
      ) : null}
    </div>
  );
}
