export const GRADES = [
  "1.00", "1.10", "1.20", "1.25", "1.30", "1.40", "1.50", "1.60", "1.70", "1.75",
  "1.80", "1.90", "2.00", "2.10", "2.20", "2.25", "2.30", "2.40", "2.50", "2.60",
  "2.70", "2.75", "2.80", "2.90", "3.00", "5.00"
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
  const number = Number(text).toFixed(2);
  return GRADES.includes(number) ? number : null;
}
