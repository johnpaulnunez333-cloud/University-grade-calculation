import { passwordChecks } from "../messages";

export default function PasswordChecklist({ password }) {
  return (
    <ul className="checklist">
      {passwordChecks(password).map((check) => (
        <li key={check.label} className={check.ok ? "ok" : "todo"}>
          {check.ok ? "\u2713" : "\u2022"} {check.label}
        </li>
      ))}
    </ul>
  );
}
