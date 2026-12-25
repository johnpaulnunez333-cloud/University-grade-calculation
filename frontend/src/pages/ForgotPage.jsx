import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import ErrorBox from "../components/ErrorBox";
import { api } from "../api";

export default function ForgotPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const address = email.trim();
    try {
      await api("/api/v1/auth/forgot", {
        method: "POST",
        body: { email: address },
        auth: false,
      });
      navigate("/reset-password", { state: { email: address } });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Forgot password?" subtitle="We will send a 6-digit recovery code to your Gmail.">
      <ErrorBox error={error} />
      <form onSubmit={handleSubmit}>
        <div className="mb-4">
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
        <button type="submit" className="btn btn-brand w-100" disabled={busy}>
          {busy ? "Sending..." : "Send recovery code"}
        </button>
      </form>
      <p className="text-center small mt-4 mb-0">
        <Link to="/login">Back to log in</Link>
      </p>
    </AuthShell>
  );
}
