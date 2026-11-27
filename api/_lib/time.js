// "Now" in the gym's local time zone. Every date/time business rule
// (subscription validity, "is this class still in the future") is evaluated
// against these values, which are passed to SQL as parameters instead of
// relying on the database server's clock/time zone.

const TIME_ZONE = process.env.GYM_TIMEZONE || "Africa/Tunis";

const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** @returns {{ date: string, time: string }} e.g. { date: "2026-11-28", time: "09:05:00" } */
export function gymNow(at = new Date()) {
  const parts = {};
  for (const p of formatter.formatToParts(at)) {
    if (p.type !== "literal") parts[p.type] = p.value;
  }
  // Intl may return "24" for midnight in some engines; normalise it.
  const hour = parts.hour === "24" ? "00" : parts.hour;
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${hour}:${parts.minute}:${parts.second}`,
  };
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Validate a YYYY-MM-DD string and return it, or null when invalid. */
export function normalizeDate(value) {
  if (typeof value !== "string") return null;
  const m = DATE_RE.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d] = m.map(Number);
  if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

/** Accept "HH:mm" or "HH:mm:ss", return "HH:mm:ss" or null when invalid. */
export function normalizeTime(value) {
  if (typeof value !== "string") return null;
  const m = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  const s = Number(m[3] || "0");
  if (h > 23 || mi > 59 || s > 59) return null;
  return `${m[1]}:${m[2]}:${(m[3] || "00")}`;
}

export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Inclusive subscription end date: start + months - 1 day, with the same
 * end-of-month clamping as java.time.LocalDate#plusMonths.
 *   addMonthsInclusive("2026-01-31", 1) -> "2026-02-27"
 *   addMonthsInclusive("2026-11-26", 1) -> "2026-12-25"
 */
export function addMonthsInclusive(startDate, months) {
  const [y, m, d] = startDate.split("-").map(Number);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const nd = Math.min(d, daysInMonth(ny, nm));
  const end = new Date(Date.UTC(ny, nm - 1, nd));
  end.setUTCDate(end.getUTCDate() - 1);
  return end.toISOString().slice(0, 10);
}

/** Compare two "YYYY-MM-DD" strings (-1, 0, 1). */
export function compareDates(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
