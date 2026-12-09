"use client";

import { useState } from "react";

export function ImportSales() {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    setBusy(true);
    setMsg(null);
    const body = new FormData();
    body.append("file", file);
    const res = await fetch("/api/sales/import", { method: "POST", body });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setMsg(`לא הצליח: ${data.error}`);
    setMsg(
      `נוספו ${data.lines} שורות מ־${data.days} ימים.` +
        (data.unmatched.length ? ` לא נמצאו בתפריט: ${data.unmatched.join(", ")}` : ""),
    );
  }

  return (
    <div className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
      <h2 className="font-bold">היסטוריית מכירות</h2>
      <p className="text-sm text-stone-500">
        מעלים ייצוא מהקופה של השבועות האחרונים, כדי שסוכן המכירות יוכל להשוות כל משמרת לרגיל.
      </p>
      <input
        type="file"
        accept=".csv,.xlsx"
        disabled={busy}
        onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
        className="w-full text-base"
      />
      {busy && <p className="text-stone-500">מעלה…</p>}
      {msg && <p>{msg}</p>}
    </div>
  );
}
