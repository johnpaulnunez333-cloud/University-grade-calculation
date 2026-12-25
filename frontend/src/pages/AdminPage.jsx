import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import HealthPanel from "../components/admin/HealthPanel";
import LogsPanel from "../components/admin/LogsPanel";
import ThreatsPanel from "../components/admin/ThreatsPanel";
import UsersPanel from "../components/admin/UsersPanel";

const TABS = [
  { key: "health", label: "System health" },
  { key: "logs", label: "Activity logs" },
  { key: "threats", label: "Threats" },
  { key: "users", label: "Users" },
];

export default function AdminPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState("health");

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <>
      <nav className="topbar d-flex justify-content-between align-items-center px-3 py-3">
        <span className="brand-text">Admin Console</span>
        <div className="d-flex align-items-center gap-2">
          <Link to="/dashboard" className="btn btn-sm btn-outline-light">Dashboard</Link>
          <span className="small d-none d-sm-inline">{user?.full_name}</span>
          <button type="button" className="btn btn-sm btn-light" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </nav>

      <main className="container py-4">
        <ul className="nav nav-pills admin-tabs mb-4 gap-2">
          {TABS.map((item) => (
            <li className="nav-item" key={item.key}>
              <button
                type="button"
                className={`nav-link ${tab === item.key ? "active" : ""}`}
                onClick={() => setTab(item.key)}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>

        {tab === "health" && <HealthPanel />}
        {tab === "logs" && <LogsPanel />}
        {tab === "threats" && <ThreatsPanel />}
        {tab === "users" && <UsersPanel />}
      </main>
    </>
  );
}
