import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { homeFor, useAuth } from "../../context/AuthContext.jsx";
import Logo from "../common/Logo.jsx";
import { Icon } from "../common/Icons.jsx";

const NAV = [
  { to: "/", label: "Home", end: true },
  { to: "/classes", label: "Classes" },
  { to: "/trainers", label: "Trainers" },
  { to: "/plans", label: "Membership" },
];

export default function PublicLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <div className="public">
      <header className="pub-header">
        <div className="container pub-header-inner">
          <Logo />
          <nav className={`pub-nav ${open ? "is-open" : ""}`} aria-label="Main">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setOpen(false)}>
                {item.label}
              </NavLink>
            ))}
            <div className="pub-nav-cta">
              {user ? (
                <Link to={homeFor(user)} className="btn btn-primary" onClick={() => setOpen(false)}>
                  Open my dashboard
                </Link>
              ) : (
                <Link to="/login" className="btn btn-primary" onClick={() => setOpen(false)}>
                  Member login
                </Link>
              )}
            </div>
          </nav>
          <button
            type="button"
            className="icon-btn pub-menu"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <Icon.Close /> : <Icon.Menu />}
          </button>
        </div>
      </header>

      <main className="pub-main">
        <Outlet />
      </main>

      <footer className="pub-footer">
        <div className="container pub-footer-inner">
          <div>
            <Logo light />
            <p className="pub-footer-text">
              The university gym. Memberships are handled in person at the reception desk; classes are booked here.
            </p>
          </div>
          <div className="pub-footer-cols">
            <div>
              <h4>Hours</h4>
              <p>Mon–Fri 06:30–22:00</p>
              <p>Sat–Sun 09:00–18:00</p>
            </div>
            <div>
              <h4>Reception</h4>
              <p>Sports Complex, Building C</p>
              <p>+216 71 000 000</p>
            </div>
            <div>
              <h4>Explore</h4>
              <p><Link to="/classes">Class schedule</Link></p>
              <p><Link to="/plans">Membership plans</Link></p>
              <p><Link to="/trainers">Trainers</Link></p>
            </div>
          </div>
        </div>
        <div className="container pub-footer-base">
          <span>© {new Date().getFullYear()} FitSphere</span>
          <span>Built for the campus community</span>
        </div>
      </footer>
    </div>
  );
}
