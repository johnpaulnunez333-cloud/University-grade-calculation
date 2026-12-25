export default function AuthShell({ title, subtitle, children }) {
  return (
    <main className="auth-shell">
      <div className="auth-card">
        <div className="brand-mark">UGC</div>
        <h1>{title}</h1>
        {subtitle && <p className="subtitle">{subtitle}</p>}
        {children}
      </div>
    </main>
  );
}
