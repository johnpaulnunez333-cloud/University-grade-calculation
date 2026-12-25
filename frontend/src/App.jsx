import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth.jsx";
import AdminPage from "./pages/AdminPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import ForgotPage from "./pages/ForgotPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import ResetPage from "./pages/ResetPage.jsx";
import SignupPage from "./pages/SignupPage.jsx";

function Loading() {
  return (
    <div className="spinner-screen">
      <div className="spinner-border text-light" role="status" aria-label="Loading" />
    </div>
  );
}

function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  if (!ready) {
    return <Loading />;
  }
  return user ? children : <Navigate to="/login" replace />;
}

function RequireAdmin({ children }) {
  const { user, ready } = useAuth();
  if (!ready) {
    return <Loading />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return user.role === "admin" ? children : <Navigate to="/dashboard" replace />;
}

function GuestOnly({ children }) {
  const { user, ready } = useAuth();
  if (!ready) {
    return <Loading />;
  }
  return user ? <Navigate to="/dashboard" replace /> : children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
      <Route path="/signup" element={<GuestOnly><SignupPage /></GuestOnly>} />
      <Route path="/forgot-password" element={<GuestOnly><ForgotPage /></GuestOnly>} />
      <Route path="/reset-password" element={<GuestOnly><ResetPage /></GuestOnly>} />
      <Route path="/dashboard" element={<RequireAuth><DashboardPage /></RequireAuth>} />
      <Route path="/admin" element={<RequireAdmin><AdminPage /></RequireAdmin>} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
