/** Visual "seats left" indicator for a class. */
export default function SeatsMeter({ capacity, booked }) {
  const left = Math.max(capacity - booked, 0);
  const ratio = capacity ? Math.min(booked / capacity, 1) : 0;
  const tone = left === 0 ? "full" : ratio >= 0.75 ? "tight" : "open";
  return (
    <div className={`seats seats-${tone}`} title={`${booked} of ${capacity} seats booked`}>
      <span className="seats-bar" aria-hidden="true">
        <span style={{ width: `${ratio * 100}%` }} />
      </span>
      <span className="seats-text">{left === 0 ? "Full" : `${left} ${left === 1 ? "seat" : "seats"} left`}</span>
    </div>
  );
}
