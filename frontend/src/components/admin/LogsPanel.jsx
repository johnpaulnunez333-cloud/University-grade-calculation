import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import ErrorBox from "../ErrorBox";

const PAGE_SIZE = 25;

const SEVERITY_BADGE = {
  info: "bg-secondary",
  warn: "bg-warning text-dark",
  error: "bg-danger",
  critical: "bg-dark",
};

export default function LogsPanel({ fixedCategory = "" }) {
  const [category, setCategory] = useState(fixedCategory);
  const [severity, setSeverity] = useState("");
  const [page, setPage] = useState(0);
  const [logs, setLogs] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api("/api/v1/admin/logs", {
        query: { category, severity, limit: PAGE_SIZE, offset: page * PAGE_SIZE },
      });
      setLogs(data.logs);
      setHasMore(data.has_more);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [category, severity, page]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <ErrorBox error={error} />
      <div className="glass mb-3 d-flex flex-wrap gap-2 align-items-end">
        {!fixedCategory && (
          <div>
            <label htmlFor="category" className="form-label small fw-semibold mb-1">Category</label>
            <select
              id="category"
              className="form-select form-select-sm"
              value={category}
              onChange={(event) => {
                setPage(0);
                setCategory(event.target.value);
              }}
            >
              <option value="">All</option>
              <option value="activity">Activity</option>
              <option value="security">Security</option>
              <option value="system">System</option>
            </select>
          </div>
        )}
        <div>
          <label htmlFor="severity" className="form-label small fw-semibold mb-1">Severity</label>
          <select
            id="severity"
            className="form-select form-select-sm"
            value={severity}
            onChange={(event) => {
              setPage(0);
              setSeverity(event.target.value);
            }}
          >
            <option value="">All</option>
            <option value="info">Info</option>
            <option value="warn">Warning</option>
            <option value="error">Error</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        <button type="button" className="btn btn-sm btn-brand" onClick={load} disabled={loading}>
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      <div className="glass">
        {logs.length === 0 ? (
          <p className="small text-muted mb-0">No log entries match these filters.</p>
        ) : (
          <div className="table-wrap">
            <table className="table table-sm align-middle mb-0">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Category</th>
                  <th>Severity</th>
                  <th>Action</th>
                  <th>Status</th>
                  <th>Actor</th>
                  <th>IP</th>
                  <th>Path</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="small text-nowrap">{new Date(log.created_at).toLocaleString()}</td>
                    <td className="small">{log.category}</td>
                    <td>
                      <span className={`badge ${SEVERITY_BADGE[log.severity] || "bg-secondary"}`}>{log.severity}</span>
                    </td>
                    <td className="small">{log.action}</td>
                    <td className="small">{log.status}</td>
                    <td className="small">{log.actor_email || "--"}</td>
                    <td className="mono">{log.ip}</td>
                    <td className="mono">{log.method} {log.path}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="d-flex justify-content-between align-items-center mt-3">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            disabled={page === 0 || loading}
            onClick={() => setPage((value) => Math.max(0, value - 1))}
          >
            Previous
          </button>
          <span className="small text-muted">Page {page + 1}</span>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            disabled={!hasMore || loading}
            onClick={() => setPage((value) => value + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </>
  );
}
