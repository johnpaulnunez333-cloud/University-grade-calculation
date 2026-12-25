import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth.jsx";
import ErrorBox from "../components/ErrorBox";
import { GRADES, STATUS_OPTIONS, normalizeGrade } from "../constants";

const GRADE_HELP = "Enter a valid CTU grade: 1.00, 1.25, 1.50, 1.75, 2.00, 2.25, 2.50, 2.75, 3.00, or 5.00.";
const EMPTY_FORM = { name: "", term: "", units: "3", status: "done", grade: "1.00" };
const TARGET_PATTERN = /^[1-5](\.\d{1,2})?$/;

const OUTLOOK_TEXT = {
  no_data: "Add a completed subject to see your GWA.",
  achieved: "Your target is already reached.",
  not_achieved: "Your target is not reached with the completed subjects.",
  unreachable: "Your target cannot be reached, even with grade 1.00 on every ongoing subject.",
  guaranteed: "Your target is safe. Any grade on the ongoing subjects keeps you within it.",
};

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [subjects, setSubjects] = useState([]);
  const [summary, setSummary] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [target, setTarget] = useState("");
  const [debouncedTarget, setDebouncedTarget] = useState("");
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedTarget(target.trim()), 400);
    return () => clearTimeout(timer);
  }, [target]);

  const loadSubjects = useCallback(async () => {
    const data = await api("/api/v1/subjects");
    setSubjects(data.subjects);
  }, []);

  const loadSummary = useCallback(async () => {
    if (debouncedTarget && !TARGET_PATTERN.test(debouncedTarget)) {
      return;
    }
    const data = await api("/api/v1/summary", { query: { target: debouncedTarget } });
    setSummary(data);
  }, [debouncedTarget]);

  const reloadAll = useCallback(async () => {
    await Promise.all([loadSubjects(), loadSummary()]);
  }, [loadSubjects, loadSummary]);

  useEffect(() => {
    loadSubjects().catch(setError);
  }, [loadSubjects]);

  useEffect(() => {
    loadSummary().catch(setError);
  }, [loadSummary]);

  const update = (field) => (event) =>
    setForm((previous) => ({ ...previous, [field]: event.target.value }));

  function startEdit(subject) {
    setEditingId(subject.id);
    setForm({
      name: subject.name,
      term: subject.term || "",
      units: subject.units,
      status: subject.status,
      grade: subject.grade || "1.00",
    });
    setNotice("");
    setError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSave(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice("");
    const grade = form.status === "done" ? normalizeGrade(form.grade) : null;
    if (form.status === "done" && grade === null) {
      setError(GRADE_HELP);
      setBusy(false);
      return;
    }
    const payload = {
      name: form.name.trim(),
      term: form.term.trim() || null,
      units: Number(form.units),
      status: form.status,
      grade,
    };
    try {
      if (editingId) {
        await api(`/api/v1/subjects/${editingId}`, { method: "PUT", body: payload });
        setNotice("Subject updated.");
      } else {
        await api("/api/v1/subjects", { method: "POST", body: payload });
        setNotice("Subject added.");
      }
      cancelEdit();
      await reloadAll();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(subject) {
    if (!window.confirm(`Delete "${subject.name}"?`)) {
      return;
    }
    setError(null);
    setNotice("");
    try {
      await api(`/api/v1/subjects/${subject.id}`, { method: "DELETE" });
      if (editingId === subject.id) {
        cancelEdit();
      }
      setNotice("Subject deleted.");
      await reloadAll();
    } catch (err) {
      setError(err);
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const outlookMessage = summary?.target
    ? summary.target.outlook === "possible"
      ? `You need an average of ${summary.target.max_average_needed} or better on your ongoing subjects.`
      : OUTLOOK_TEXT[summary.target.outlook]
    : null;

  const statusLabel = (value) => STATUS_OPTIONS.find((option) => option.value === value)?.label || value;

  return (
    <>
      <nav className="topbar d-flex justify-content-between align-items-center px-3 py-3">
        <span className="brand-text">University Grade Calculation</span>
        <div className="d-flex align-items-center gap-2">
          {user?.role === "admin" && (
            <Link to="/admin" className="btn btn-sm btn-outline-light">Admin</Link>
          )}
          <span className="small d-none d-sm-inline">{user?.full_name}</span>
          <button type="button" className="btn btn-sm btn-light" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </nav>

      <main className="container py-4">
        <ErrorBox error={error} />
        {notice && <div className="alert alert-success py-2 small">{notice}</div>}

        <div className="row g-4">
          <div className="col-lg-5">
            <section className="glass mb-4 text-center">
              <div className="stat-label">General Weighted Average</div>
              <div className="gwa-value my-3">{summary?.gwa ?? "--"}</div>
              <div className="row g-2 text-center">
                <div className="col-4">
                  <div className="stat-label">Completed</div>
                  <div className="stat-value">{summary?.done_units ?? "0"}</div>
                </div>
                <div className="col-4">
                  <div className="stat-label">Ongoing</div>
                  <div className="stat-value">{summary?.ongoing_units ?? "0"}</div>
                </div>
                <div className="col-4">
                  <div className="stat-label">Total units</div>
                  <div className="stat-value">{summary?.total_units ?? "0"}</div>
                </div>
              </div>
            </section>

            <section className="glass mb-4">
              <label htmlFor="target" className="form-label fw-semibold small">Target GWA</label>
              <input
                id="target"
                className="form-control"
                inputMode="decimal"
                placeholder="e.g. 1.75"
                maxLength={4}
                value={target}
                onChange={(event) => setTarget(event.target.value)}
              />
              <div className="form-text">Enter a value from 1.00 to 5.00. Lower is better.</div>
              {outlookMessage && <div className="alert alert-info small mt-3 mb-0">{outlookMessage}</div>}
            </section>

            <section className="glass">
              <h2 className="h6 fw-bold mb-3">Per term</h2>
              {summary?.per_term?.length ? (
                <ul className="list-unstyled mb-0">
                  {summary.per_term.map((term) => (
                    <li key={term.term} className="d-flex justify-content-between py-2 border-bottom small">
                      <span>{term.term}</span>
                      <span>GWA {term.gwa ?? "--"} · {term.subjects} subject(s)</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="small text-muted mb-0">No subjects yet.</p>
              )}
            </section>
          </div>

          <div className="col-lg-7">
            <section className="glass mb-4">
              <h2 className="h5 fw-bold mb-3">{editingId ? "Edit subject" : "Add subject"}</h2>
              <form onSubmit={handleSave}>
                <div className="row g-2">
                  <div className="col-12">
                    <label htmlFor="name" className="form-label small fw-semibold">Subject name</label>
                    <input id="name" className="form-control" required maxLength={80} value={form.name} onChange={update("name")} />
                  </div>
                  <div className="col-md-6">
                    <label htmlFor="term" className="form-label small fw-semibold">Term</label>
                    <input id="term" className="form-control" placeholder="e.g. 1st Sem 2026-2027" maxLength={30} value={form.term} onChange={update("term")} />
                  </div>
                  <div className="col-md-3">
                    <label htmlFor="units" className="form-label small fw-semibold">Units</label>
                    <input
                      id="units"
                      type="number"
                      className="form-control"
                      required
                      min="0.5"
                      max="10"
                      step="0.5"
                      value={form.units}
                      onChange={update("units")}
                    />
                  </div>
                  <div className="col-md-3">
                    <label htmlFor="status" className="form-label small fw-semibold">Status</label>
                    <select id="status" className="form-select" value={form.status} onChange={update("status")}>
                      {STATUS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label htmlFor="grade" className="form-label small fw-semibold">Grade</label>
                    <input
                      id="grade"
                      className="form-control"
                      list="grade-options"
                      inputMode="decimal"
                      placeholder="e.g. 1.75"
                      autoComplete="off"
                      disabled={form.status !== "done"}
                      value={form.grade}
                      onChange={update("grade")}
                    />
                    <datalist id="grade-options">
                      {GRADES.map((grade) => (
                        <option key={grade} value={grade} />
                      ))}
                    </datalist>
                  </div>
                </div>
                <div className="d-flex gap-2 mt-3">
                  <button type="submit" className="btn btn-brand" disabled={busy}>
                    {editingId ? "Save changes" : "Add subject"}
                  </button>
                  {editingId && (
                    <button type="button" className="btn btn-outline-secondary" onClick={cancelEdit}>
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </section>

            <section className="glass">
              <h2 className="h5 fw-bold mb-3">Your subjects</h2>
              {subjects.length === 0 ? (
                <p className="text-muted small mb-0">No subjects yet. Add your first subject above.</p>
              ) : (
                <div className="table-wrap">
                  <table className="table align-middle mb-0">
                    <thead>
                      <tr>
                        <th>Subject</th>
                        <th>Term</th>
                        <th>Units</th>
                        <th>Status</th>
                        <th>Grade</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {subjects.map((subject) => (
                        <tr key={subject.id}>
                          <td>{subject.name}</td>
                          <td className="small">{subject.term || "--"}</td>
                          <td>{subject.units}</td>
                          <td>
                            <span className={`status-pill status-${subject.status}`}>{statusLabel(subject.status)}</span>
                          </td>
                          <td>{subject.grade || "--"}</td>
                          <td className="text-nowrap">
                            <button type="button" className="btn btn-sm btn-outline-primary me-1" onClick={() => startEdit(subject)}>
                              Edit
                            </button>
                            <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(subject)}>
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
