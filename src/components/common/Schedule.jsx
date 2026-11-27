import { formatTime, dayHeading, formatDate } from "../../utils/format.js";
import SeatsMeter from "./SeatsMeter.jsx";
import Badge from "./Badge.jsx";

/** Group a class list by classDate preserving API order. */
export function groupByDate(classes = []) {
  const map = new Map();
  for (const c of classes) {
    if (!map.has(c.classDate)) map.set(c.classDate, []);
    map.get(c.classDate).push(c);
  }
  return [...map.entries()].map(([date, items]) => ({ date, items }));
}

/**
 * Day-by-day class schedule. `renderAction(cls)` lets the member page add a
 * booking button; visitors get the same layout without it.
 */
export default function Schedule({ classes, renderAction, showStatus = false }) {
  const days = groupByDate(classes);
  return (
    <div className="schedule">
      {days.map(({ date, items }) => (
        <section key={date} className="schedule-day">
          <header className="schedule-day-head">
            <h3>{dayHeading(date)}</h3>
            <span>{formatDate(date, { weekday: false, year: true })}</span>
          </header>
          <ul className="schedule-list">
            {items.map((c) => (
              <li key={c.id} className={`session ${c.status !== "SCHEDULED" ? "session-off" : ""}`}>
                <div className="session-time">
                  <strong>{formatTime(c.startTime)}</strong>
                  <span>{formatTime(c.endTime)}</span>
                </div>
                <div className="session-main">
                  <div className="session-title">
                    <h4>{c.name}</h4>
                    {showStatus && c.status !== "SCHEDULED" && <Badge status={c.status} />}
                  </div>
                  <p className="session-trainer">
                    {c.trainerName}
                    {c.trainerSpecialization ? ` · ${c.trainerSpecialization}` : ""}
                  </p>
                  {c.description && <p className="session-desc">{c.description}</p>}
                </div>
                <div className="session-side">
                  <SeatsMeter capacity={c.capacity} booked={c.activeBookingsCount} />
                  {renderAction && <div className="session-action">{renderAction(c)}</div>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
