import { errorText } from "../messages";

export default function ErrorBox({ error }) {
  if (!error) {
    return null;
  }

  if (typeof error === "string") {
    return (
      <div className="alert alert-danger py-2 small" role="alert">
        {error}
      </div>
    );
  }

  const details = Array.isArray(error.details) ? error.details : [];

  return (
    <div className="alert alert-danger py-2 small" role="alert">
      <div>{errorText(error.code)}</div>
      {details.length > 0 && (
        <ul className="mb-0 ps-3 mt-1">
          {details.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
