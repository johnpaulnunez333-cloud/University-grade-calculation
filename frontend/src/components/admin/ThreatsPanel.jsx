import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import ErrorBox from "../ErrorBox";
import LogsPanel from "./LogsPanel";

export default function ThreatsPanel() {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState("");
  const [ip, setIp] = useState("");
  const [minutes, setMinutes] = useState("60");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setSummary(await api("/api/v1/admin/threats/summary"));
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

  async function handleBlock(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice("");
    const address = ip.trim();
    try {
      await api("/api/v1/admin/threats/block", {
        method: "POST",
        body: { ip: address, minutes: Number(minutes), reason: reason.trim() },
      });
      setNotice(`Blocked ${address} for ${minutes} minute(s).`);
      setIp("");
      setReason("");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleUnblock(address) {
    setError(null);
    setNotice("");
    try {
      await api("/api/v1/admin/threats/unblock", { method: "POST", body: { ip: address } });
      setNotice(`Unblocked ${address}.`);
      await load();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <>
      <ErrorBox error={error} />
      {notice && <div className="alert alert-success py-2 small">{notice}</div>}

      <div className="row g-4 mb-4">
        <div className="col-lg-6">
          <section className="glass h-100">
            <h2 className="h6 fw-bold mb-3">Threat types (last 24 hours)</h2>
            {summary?.by_action?.length ? (
              <ul className="list-unstyled mb-0">
                {summary.by_action.map((item) => (
                  <li key={item.action} className="d-flex justify-content-between border-bottom py-2 small">
                    <span className="mono">{item.action}</span>
                    <span className="fw-bold">{item.count}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small text-muted mb-0">No threats recorded in the last 24 hours.</p>
            )}

            <h2 className="h6 fw-bold mt-4 mb-3">Top sources (last 24 hours)</h2>
            {summary?.top_ips?.length ? (
              <ul className="list-unstyled mb-0">
                {summary.top_ips.map((item) => (
                  <li key={item.ip} className="d-flex justify-content-between border-bottom py-2 small">
                    <span className="mono">{item.ip}</span>
                    <span className="fw-bold">{item.count} events</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small text-muted mb-0">No sources to show.</p>
            )}
          </section>
        </div>

        <div className="col-lg-6">
          <section className="glass h-100">
            <h2 className="h6 fw-bold mb-3">Block an IP address</h2>
            <form onSubmit={handleBlock}>
              <div className="mb-2">
                <label htmlFor="block-ip" className="form-label small fw-semibold">IP address</label>
                <input
                  id="block-ip"
                  className="form-control form-control-sm"
                  required
                  maxLength={45}
                  value={ip}
                  onChange={(event) => setIp(event.target.value)}
                />
              </div>
              <div className="mb-2">
                <label htmlFor="block-minutes" className="form-label small fw-semibold">Duration (minutes)</label>
                <input
                  id="block-minutes"
                  type="number"
                  min="1"
                  max="10080"
                  className="form-control form-control-sm"
                  required
                  value={minutes}
                  onChange={(event) => setMinutes(event.target.value)}
                />
              </div>
              <div className="mb-3">
                <label htmlFor="block-reason" className="form-label small fw-semibold">Reason</label>
                <input
                  id="block-reason"
                  className="form-control form-control-sm"
                  required
                  minLength={3}
                  maxLength={120}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-sm btn-brand" disabled={busy}>
                {busy ? "Blocking..." : "Block IP"}
              </button>
            </form>

            <h2 className="h6 fw-bold mt-4 mb-3">Currently blocked</h2>
            {summary?.blocked?.length ? (
              <div className="table-wrap">
                <table className="table table-sm align-middle mb-0">
                  <tbody>
                    {summary.blocked.map((item) => (
                      <tr key={item.ip}>
                        <td className="mono">{item.ip}</td>
                        <td className="small">{item.reason}</td>
                        <td className="small text-nowrap">until {new Date(item.blocked_until).toLocaleTimeString()}</td>
                        <td className="text-end">
                          <button type="button" className="btn btn-sm btn-outline-success" onClick={() => handleUnblock(item.ip)}>
                            Unblock
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="small text-muted mb-0">No IP addresses are blocked.</p>
            )}
          </section>
        </div>
      </div>

      <h2 className="h6 fw-bold text-light mb-3">Recent threat events</h2>
      <LogsPanel fixedCategory="security" />
    </>
  );
}
