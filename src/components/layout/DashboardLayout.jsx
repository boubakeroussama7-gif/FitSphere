import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import Logo from "../common/Logo.jsx";
import { Icon } from "../common/Icons.jsx";
import { initials } from "../../utils/format.js";

const ADMIN_NAV = [
  { to: "/admin", label: "Overview", icon: Icon.Dashboard, end: true },
  { to: "/admin/members", label: "Members", icon: Icon.Users },
  { to: "/admin/subscriptions", label: "Subscriptions", icon: Icon.Subscription },
  { to: "/admin/payments", label: "Payments", icon: Icon.Payment },
  { to: "/admin/classes", label: "Classes", icon: Icon.Calendar },
  { to: "/admin/bookings", label: "Bookings", icon: Icon.Booking },
  { to: "/admin/trainers", label: "Trainers", icon: Icon.Trainer },
  { to: "/admin/plans", label: "Plans", icon: Icon.Plan },
  { to: "/admin/account", label: "My account", icon: Icon.User },
];

const MEMBER_NAV = [
  { to: "/member", label: "Dashboard", icon: Icon.Dashboard, end: true },
  { to: "/member/classes", label: "Classes", icon: Icon.Calendar },
  { to: "/member/bookings", label: "My bookings", icon: Icon.Booking },
  { to: "/member/subscription", label: "My subscription", icon: Icon.Subscription },
  { to: "/member/profile", label: "My profile", icon: Icon.User },
];

export default function DashboardLayout({ role }) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const nav = role === "ADMIN" ? ADMIN_NAV : MEMBER_NAV;

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  async function handleLogout() {
    await logout();
    toast.info("You are signed out.");
    navigate("/", { replace: true });
  }

  return (
    <div className={`dash ${open ? "dash-nav-open" : ""}`}>
      <aside className="dash-side">
        <div className="dash-side-top">
          <Logo light to={role === "ADMIN" ? "/admin" : "/member"} />
          <button type="button" className="icon-btn icon-btn-light dash-close" onClick={() => setOpen(false)} aria-label="Close menu">
            <Icon.Close />
          </button>
        </div>
        <p className="dash-role">{role === "ADMIN" ? "Administration" : "Member area"}</p>
        <nav className="dash-nav" aria-label={role === "ADMIN" ? "Administration" : "Member"}>
          {nav.map(({ to, label, icon: Ico, end }) => (
            <NavLink key={to} to={to} end={end}>
              <Ico />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="dash-side-bottom">
          <NavLink to="/" className="dash-public-link">
            <Icon.Arrow />
            <span>Public site</span>
          </NavLink>
          <button type="button" className="dash-logout" onClick={handleLogout}>
            <Icon.Logout />
            <span>Log out</span>
          </button>
        </div>
      </aside>
      <div className="dash-scrim" onClick={() => setOpen(false)} aria-hidden="true" />

      <div className="dash-main">
        <header className="dash-top">
          <button type="button" className="icon-btn dash-burger" onClick={() => setOpen(true)} aria-label="Open menu">
            <Icon.Menu />
          </button>
          <div className="dash-user">
            <span className="avatar" aria-hidden="true">{initials(user?.fullName)}</span>
            <span className="dash-user-text">
              <strong>{user?.fullName}</strong>
              <small>{user?.email}</small>
            </span>
          </div>
        </header>
        <main className="dash-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
