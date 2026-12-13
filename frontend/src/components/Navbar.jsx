import { NavLink, Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { label } from "../ticketOptions";

const navClass = ({ isActive }) => "btn " + (isActive ? "bg-accent text-primary-deep" : "btn-ghost");

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="border-b border-border bg-background/95 backdrop-blur">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
        <Link to="/tickets" className="brand mr-auto min-w-max" translate="no"><img width="32" height="32" src="/favicon.svg" alt="" />Ticket System</Link>
        <div className="order-last flex w-full flex-wrap gap-1 sm:order-none sm:w-auto">
          <NavLink to="/tickets" className={navClass}>Tickets</NavLink>
          {user.role === "ADMIN" && <NavLink to="/admin" className={navClass}>Admin Panel</NavLink>}
        </div>
        <span className="hidden max-w-44 truncate text-sm text-muted-foreground lg:inline">
          {user.username} · {label(user.role)}
        </span>
        <button type="button" className="btn btn-outline" onClick={() => { logout(); navigate("/login"); }}>Log Out</button>
      </nav>
    </header>
  );
}
