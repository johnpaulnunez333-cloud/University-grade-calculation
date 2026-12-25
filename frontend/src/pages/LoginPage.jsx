import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import ErrorBox from "../components/ErrorBox";
import { useAuth } from "../auth.jsx";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const notice = location.state?.message;

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Log in to track your grades and GWA.">
      {notice && <div className="alert alert-success py-2 small">{notice}</div>}
      <ErrorBox error={error} />
      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <label htmlFor="email" className="form-label small fw-semibold">Email</label>
          <input
            id="email"
            type="email"
            className="form-control"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="mb-2">
          <div className="d-flex justify-content-between align-items-center">
            <label htmlFor="password" className="form-label small fw-semibold">Password</label>
            <button type="button" className="btn btn-link p-0 toggle-pw" onClick={() => setShowPassword((value) => !value)}>
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            className="form-control"
            autoComplete="current-password"
            required
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        <div className="text-end mb-4">
          <Link to="/forgot-password" className="small">Forgot password?</Link>
        </div>
        <button type="submit" className="btn btn-brand w-100" disabled={busy}>
          {busy ? "Logging in..." : "Log in"}
        </button>
      </form>
      <p className="text-center small mt-4 mb-0">
        New here? <Link to="/signup">Create an account</Link>
      </p>
    </AuthShell>
  );
}
