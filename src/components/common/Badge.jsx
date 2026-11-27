const TONES = {
  ACTIVE: "good",
  BOOKED: "good",
  PAID: "good",
  SCHEDULED: "info",
  INACTIVE: "muted",
  CANCELLED: "bad",
  COMPLETED: "muted",
  EXPIRED: "warn",
};

/** Status pill. `tone` can override the automatic mapping. */
export default function Badge({ children, tone, status }) {
  const label = children ?? status;
  const t = tone || TONES[String(status || label).toUpperCase()] || "muted";
  return <span className={`badge badge-${t}`}>{formatLabel(label)}</span>;
}

function formatLabel(value) {
  if (typeof value !== "string") return value;
  return value.charAt(0) + value.slice(1).toLowerCase();
}
