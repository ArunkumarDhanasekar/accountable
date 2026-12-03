import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  Building2,
  Handshake,
  Kanban,
  LayoutDashboard,
  Users,
} from "lucide-react";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/organizations", label: "Organizations", icon: Building2, end: false },
  { to: "/contacts", label: "Contacts", icon: Users, end: false },
  { to: "/deals", label: "Deals", icon: Handshake, end: false },
  { to: "/pipeline", label: "Pipeline", icon: Kanban, end: false },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const isPipeline = pathname.startsWith("/pipeline");

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Primary navigation">
        <NavLink to="/" className="brand-mark">
          <span className="brand-dot" aria-hidden="true">
            A
          </span>
          <span className="brand-name">Accountable</span>
        </NavLink>
        <div className="brand-tagline">Daily sales ledger</div>

        <nav className="nav-list">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `nav-link${isActive ? " active" : ""}`
              }
            >
              <Icon size={17} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-footer-title">
            {isPipeline ? "Live totals" : "Local workspace"}
          </div>
          <div className="sidebar-footer-text">
            {isPipeline
              ? "Moving a deal updates its close probability and recalculates open pipeline instantly."
              : "Changes save automatically to your local SQLite sales ledger."}
          </div>
        </div>
      </aside>

      <main className="main-content">{children}</main>
    </div>
  );
}
