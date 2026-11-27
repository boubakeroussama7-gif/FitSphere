// Display helpers. All API dates are "YYYY-MM-DD", times "HH:mm:ss".

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function parseDate(value) {
  if (!value) return null;
  const [y, m, d] = String(value).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** "2026-11-28" -> "Sat 28 Nov" (with year when it is not the current year) */
export function formatDate(value, { weekday = true, year = "auto" } = {}) {
  const d = parseDate(value);
  if (!d) return "—";
  const showYear = year === true || (year === "auto" && d.getFullYear() !== new Date().getFullYear());
  const parts = [`${d.getDate()} ${MONTHS[d.getMonth()]}`];
  if (showYear) parts.push(String(d.getFullYear()));
  return (weekday ? `${DAY_NAMES[d.getDay()]} ` : "") + parts.join(" ");
}

export function formatLongDate(value) {
  const d = parseDate(value);
  if (!d) return "—";
  return `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "07:30:00" -> "07:30" */
export function formatTime(value) {
  return value ? String(value).slice(0, 5) : "—";
}

/** "2026-11-26T14:30:00" -> "26 Nov, 14:30" */
export function formatDateTime(value) {
  if (!value) return "—";
  const [date, time] = String(value).split("T");
  return `${formatDate(date, { weekday: false })}, ${formatTime(time || "")}`;
}

export function formatMoney(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return `${n.toFixed(2)} TND`;
}

/** Whole days from today until `value` (negative when in the past). */
export function daysUntil(value) {
  const d = parseDate(value);
  if (!d) return null;
  const now = parseDate(todayISO());
  return Math.round((d - now) / 86400000);
}

export function relativeDay(value) {
  const n = daysUntil(value);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  return formatDate(value);
}

const LONG_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "Today" / "Tomorrow" / full weekday name — for schedule group headings. */
export function dayHeading(value) {
  const n = daysUntil(value);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  const d = parseDate(value);
  return d ? LONG_DAYS[d.getDay()] : "—";
}

export function initials(name = "") {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

export function pluralize(n, singular, plural = singular + "s") {
  return `${n} ${n === 1 ? singular : plural}`;
}
