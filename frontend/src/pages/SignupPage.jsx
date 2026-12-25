import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import ErrorBox from "../components/ErrorBox";
import PasswordChecklist from "../components/PasswordChecklist";
import { useAuth } from "../auth.jsx";
import { passwordIsStrong } from "../messages";

export default function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: "", email: "", password: "", confirm: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const update = (field) => (event) =>
    setForm((previous) => ({ ...previous, [field]: event.target.value }));

  const mismatch = form.confirm.length > 0 && form.password !== form.confirm;

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    if (!passwordIsStrong(form.password)) {
      setError("Your password does not meet all the requirements.");
      return;
    }
    if (form.password !== form.confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await signup(form.fullName.trim(), form.email.trim(), form.password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Create your account" subtitle="Save your subjects and grades securely.">
      <ErrorBox error={error} />
      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <label htmlFor="fullName" className="form-label small fw-semibold">Full name</label>
          <input
            id="fullName"
            className="form-control"
            autoComplete="name"
            required
            minLength={2}
            maxLength={80}
            value={form.fullName}
            onChange={update("fullName")}
          />
        </div>
        <div className="mb-3">
          <label htmlFor="email" className="form-label small fw-semibold">Email</label>
          <input
            id="email"
            type="email"
            className="form-control"
            autoComplete="email"
            required
            maxLength={254}
            value={form.email}
            onChange={update("email")}
          />
        </div>
        <div className="mb-3">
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
            autoComplete="new-password"
            required
            maxLength={128}
            value={form.password}
            onChange={update("password")}
          />
          <PasswordChecklist password={form.password} />
        </div>
        <div className="mb-4">
          <label htmlFor="confirm" className="form-label small fw-semibold">Confirm password</label>
          <input
            id="confirm"
            type={showPassword ? "text" : "password"}
            className={`form-control ${mismatch ? "is-invalid" : ""}`}
            autoComplete="new-password"
            required
            maxLength={128}
            value={form.confirm}
            onChange={update("confirm")}
          />
          {mismatch && <div className="invalid-feedback">Passwords do not match.</div>}
        </div>
        <button type="submit" className="btn btn-brand w-100" disabled={busy}>
          {busy ? "Creating account..." : "Sign up"}
        </button>
      </form>
      <p className="text-center small mt-4 mb-0">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthShell>
  );
}
