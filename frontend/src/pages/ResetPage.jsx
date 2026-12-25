import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import ErrorBox from "../components/ErrorBox";
import PasswordChecklist from "../components/PasswordChecklist";
import { api } from "../api";
import { passwordIsStrong } from "../messages";

export default function ResetPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  function validate() {
    if (!/^\d{6}$/.test(code)) {
      return "Enter the 6-digit code sent to your Gmail.";
    }
    if (!passwordIsStrong(password)) {
      return "Your new password does not meet all the requirements.";
    }
    if (password !== confirm) {
      return "Passwords do not match.";
    }
    return null;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await api("/api/v1/auth/reset", {
        method: "POST",
        body: { email: email.trim(), code, new_password: password },
        auth: false,
      });
      navigate("/login", {
        replace: true,
        state: { message: "Your password has been reset. You can log in now." },
      });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Reset password" subtitle="Enter the code from your email and choose a new password.">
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
        <div className="mb-3">
          <label htmlFor="code" className="form-label small fw-semibold">Recovery code</label>
          <input
            id="code"
            className="form-control text-center fw-bold"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
          />
          <div className="form-text">The code expires in 10 minutes. Check your Gmail inbox and spam folder.</div>
        </div>
        <div className="mb-3">
          <div className="d-flex justify-content-between align-items-center">
            <label htmlFor="password" className="form-label small fw-semibold">New password</label>
            <button type="button" className="btn btn-link p-0 toggle-pw" onClick={() => setShowPassword((value) => !value)}>
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            className="form-control"
            autoComplete="new-password"
            required
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <PasswordChecklist password={password} />
        </div>
        <div className="mb-4">
          <label htmlFor="confirm" className="form-label small fw-semibold">Confirm new password</label>
          <input
            id="confirm"
            type={showPassword ? "text" : "password"}
            className="form-control"
            autoComplete="new-password"
            required
            maxLength={128}
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-brand w-100" disabled={busy}>
          {busy ? "Resetting..." : "Reset password"}
        </button>
      </form>
      <p className="text-center small mt-4 mb-0">
        Did not get a code? <Link to="/forgot-password">Request again</Link>
      </p>
    </AuthShell>
  );
}
