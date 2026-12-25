export const GRADES = [
  ...Array.from({ length: 41 }, (_, index) => (1 + index * 0.05).toFixed(2)),
  "5.00",
];

export const STATUS_OPTIONS = [
  { value: "done", label: "Completed" },
  { value: "ongoing", label: "Ongoing" },
  { value: "inc", label: "INC" },
];

export function normalizeGrade(value) {
  const text = String(value ?? "").trim().replace(",", ".");
  if (!/^\d(\.\d{1,2})?$/.test(text)) {
    return null;
  }
  const hundredths = Math.round(Number(text) * 100);
  if (hundredths === 500) {
    return "5.00";
  }
  if (hundredths >= 100 && hundredths <= 300 && hundredths % 5 === 0) {
    return (hundredths / 100).toFixed(2);
  }
  return null;
}
