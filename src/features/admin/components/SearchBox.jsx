import { Icon } from "../../../components/common/Icons.jsx";

export default function SearchBox({ value, onChange, placeholder = "Search…" }) {
  return (
    <label className="search">
      <Icon.Search />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </label>
  );
}

/** Case-insensitive match of `q` against any of the given fields. */
export function matches(q, ...fields) {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return fields.some((f) => String(f ?? "").toLowerCase().includes(needle));
}
