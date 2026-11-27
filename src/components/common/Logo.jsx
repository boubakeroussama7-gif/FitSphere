import { Link } from "react-router-dom";

export default function Logo({ to = "/", light = false }) {
  return (
    <Link to={to} className={`logo ${light ? "logo-light" : ""}`} aria-label="FitSphere home">
      <svg width="28" height="28" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill={light ? "#f3f0e8" : "#14213d"} />
        <path d="M14 20h36v7H24v6h22v7H24v10h-10z" fill={light ? "#14213d" : "#f3f0e8"} />
        <circle cx="50" cy="46" r="5" fill="#d7263d" />
      </svg>
      <span>FitSphere</span>
    </Link>
  );
}
