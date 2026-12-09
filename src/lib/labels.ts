// Hebrew labels shown in the app.
export const TYPE_LABEL: Record<string, string> = {
  stock_alert: "חוסרים במלאי",
  returned_dish: "מנות שחזרו",
  change_request: "בקשות לשינוי",
  compliment: "מחמאות",
  incident: "אירועים",
  other: "עוד",
};
export const TYPE_ORDER = ["stock_alert", "returned_dish", "incident", "change_request", "other", "compliment"];

export const REASON_LABEL: Record<string, string> = {
  unknown_item: "פריט לא מוכר",
  unmatched_dish: "מנה לא בתפריט",
  low_confidence: "לא בטוח",
  quantity_anomaly: "כמות חריגה",
  quote_not_found: "לא נמצא בסיכום",
};

export const SHIFT_LABEL: Record<string, string> = { lunch: "צהריים", dinner: "ערב" };

export const STATUS_LABEL: Record<string, { text: string; className: string }> = {
  received: { text: "התקבל", className: "bg-stone-100 text-stone-700" },
  processing: { text: "בעיבוד…", className: "bg-amber-100 text-amber-800" },
  parsed: { text: "מוכן", className: "bg-green-100 text-green-800" },
  needs_review: { text: "לבדיקה", className: "bg-amber-100 text-amber-800" },
  failed: { text: "נכשל", className: "bg-red-100 text-red-800" },
};

export const FLAG_LABEL: Record<string, string> = { high: "הרבה יותר מהרגיל", low: "הרבה פחות מהרגיל", missing: "לא נמכר בכלל" };

export function formatDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y.slice(2)}`;
}
