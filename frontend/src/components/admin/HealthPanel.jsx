import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import ErrorBox from "../ErrorBox";

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${days}d ${hours}h ${minutes}m`;
}

function Stat({ label, value }) {
  return (
    <div className="col-6 col-md-4">
      <div className="glass h-100">
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
      </div>
    </div>
  );
}

export default function HealthPanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setData(await api("/api/v1/admin/health"));
      setError(null);
    } catch (err) {
      setError(err);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);

  if (!data) {
    return (
      <>
        <ErrorBox error={error} />
        {!error && <p className="text-light">Loading system health...</p>}
      </>
    );
  }

  const healthy = data.status === "ok";
  const poolInUse = data.pool.pool_size - data.pool.pool_available;

  return (
    <>
      <ErrorBox error={error} />
      <div className="glass mb-4 d-flex justify-content-between align-items-center">
        <div>
          <div className="stat-label">Overall status</div>
          <div className="stat-value">{data.status.toUpperCase()}</div>
        </div>
        <span className={`badge fs-6 ${healthy ? "bg-success" : "bg-warning text-dark"}`}>
          {healthy ? "Healthy" : "Degraded"}
        </span>
      </div>

      <div className="row g-3">
        <Stat label="Uptime" value={formatUptime(data.uptime_seconds)} />
        <Stat label="Database latency" value={`${data.db_latency_ms} ms`} />
        <Stat label="Peak memory" value={`${data.memory_mb} MB`} />
        <Stat label="Python" value={data.python_version} />
        <Stat label="DB connections in use" value={`${poolInUse} / ${data.pool.pool_size}`} />
        <Stat label="Requests waiting" value={data.pool.requests_waiting} />
        <Stat label="Users" value={data.counts.users} />
        <Stat label="Subjects" value={data.counts.subjects} />
        <Stat label="Active sessions" value={data.counts.active_sessions} />
        <Stat label="Errors (last hour)" value={data.counts.errors_last_hour} />
        <Stat label="Threats (last hour)" value={data.counts.threats_last_hour} />
        <Stat label="Blocked IPs" value={data.counts.blocked_ips} />
        <Stat label="Recovery email" value={data.mail_configured ? "Configured" : "Missing"} />
      </div>
      <p className="small text-light mt-3 mb-0">Refreshes automatically every 30 seconds.</p>
    </>
  );
}
