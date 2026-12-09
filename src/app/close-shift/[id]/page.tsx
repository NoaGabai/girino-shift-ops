import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { FLAG_LABEL, REASON_LABEL, SHIFT_LABEL, STATUS_LABEL, TYPE_LABEL, TYPE_ORDER, formatDate } from "@/lib/labels";
import { RetryButton } from "./RetryButton";

type Item = {
  id: string;
  type: string;
  summary_he: string | null;
  quote: string;
  needs_review: boolean;
  review_reasons: string[];
  confidence: number | null;
};

type SalesInsights = {
  headline_he: string;
  highlights: { dish_code: string | null; note_he: string }[];
  unmatched: string[];
  lines: number;
  comparison: {
    pastShifts: number;
    totalToday: number;
    totalUsual: number | null;
    dishes: { menu_item_id: string; today: number; usual: number | null; flag: string | null }[];
  };
};

export default function Page(props: PageProps<"/close-shift/[id]">) {
  return (
    <div className="space-y-5">
      <Link href="/close-shift" className="text-stone-500">→ סגירת משמרת</Link>
      <Suspense fallback={<p className="text-stone-400">טוען…</p>}>
        <Result params={props.params} />
      </Suspense>
    </div>
  );
}

async function Result({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: shift } = await supabase
    .from("shifts")
    .select("id, shift_date, shift, status, summary_text, transcript, shift_context_he, sales_insights, error, pos_path")
    .eq("id", id)
    .maybeSingle();
  if (!shift) return <p>המשמרת לא נמצאה.</p>;

  const { data: items } = await supabase
    .from("shift_items")
    .select("id, type, summary_he, quote, needs_review, review_reasons, confidence")
    .eq("shift_id", id)
    .order("created_at");
  const sales = shift.sales_insights as SalesInsights | null;
  const status = STATUS_LABEL[shift.status] ?? STATUS_LABEL.received;
  const list = (items ?? []) as Item[];

  let flagged: { name: string; today: number; usual: number | null; flag: string }[] = [];
  if (sales) {
    const ids = sales.comparison.dishes.filter((d) => d.flag).map((d) => d.menu_item_id);
    const { data: names } = ids.length
      ? await supabase.from("menu_items").select("id, name_he").in("id", ids)
      : { data: [] as { id: string; name_he: string }[] };
    const byId = new Map((names ?? []).map((n) => [n.id, n.name_he]));
    flagged = sales.comparison.dishes
      .filter((d) => d.flag)
      .map((d) => ({ name: byId.get(d.menu_item_id) ?? "?", today: d.today, usual: d.usual, flag: d.flag! }));
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">
          {formatDate(shift.shift_date)} · {SHIFT_LABEL[shift.shift]}
        </h1>
        <span className={`rounded-full px-3 py-1 ${status.className}`}>{status.text}</span>
      </div>

      {shift.status === "failed" && (
        <div className="space-y-2 rounded-2xl bg-red-50 p-4 text-red-900">
          <p>העיבוד לא הצליח. הסיכום והקבצים שמורים.</p>
          <p className="text-sm opacity-70" dir="ltr">{shift.error}</p>
          <RetryButton shiftId={shift.id} />
        </div>
      )}
      {(shift.status === "received" || shift.status === "processing") && (
        <div className="space-y-2 rounded-2xl bg-amber-50 p-4">
          <p>הסיכום עוד לא עובד.</p>
          <RetryButton shiftId={shift.id} label="לעבד עכשיו" />
        </div>
      )}

      {shift.shift_context_he && <p className="text-lg text-stone-600">{shift.shift_context_he}</p>}

      {TYPE_ORDER.map((type) => {
        const group = list.filter((i) => i.type === type);
        if (!group.length) return null;
        return (
          <section key={type} className="space-y-2">
            <h2 className="font-bold text-stone-600">{TYPE_LABEL[type]}</h2>
            {group.map((i) => (
              <div
                key={i.id}
                className={`rounded-xl bg-white p-3 ring-1 ${i.needs_review ? "ring-amber-400" : "ring-stone-200"}`}
              >
                <p className="text-lg">{i.summary_he ?? i.quote}</p>
                <p className="mt-1 text-sm text-stone-400">״{i.quote}״</p>
                {i.review_reasons.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {i.review_reasons.map((r) => (
                      <span key={r} className="rounded-full bg-amber-100 px-2 py-0.5 text-sm text-amber-800">
                        {REASON_LABEL[r] ?? r}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </section>
        );
      })}

      {sales && (
        <section className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
          <h2 className="font-bold text-stone-600">מכירות</h2>
          <p className="text-lg">{sales.headline_he}</p>
          <p className="text-sm text-stone-500">
            {sales.comparison.totalToday} מנות
            {sales.comparison.totalUsual !== null && ` · בדרך כלל ${sales.comparison.totalUsual}`}
            {` · השוואה ל־${sales.comparison.pastShifts} משמרות קודמות`}
          </p>
          <ul className="list-disc space-y-1 pr-5">
            {sales.highlights.map((h, n) => (
              <li key={n}>{h.note_he}</li>
            ))}
          </ul>
          {flagged.length > 0 && (
            <table className="w-full text-sm">
              <thead className="text-stone-500">
                <tr>
                  <th className="text-right font-normal">מנה</th>
                  <th className="font-normal">היום</th>
                  <th className="font-normal">רגיל</th>
                  <th className="text-right font-normal"></th>
                </tr>
              </thead>
              <tbody>
                {flagged.map((f) => (
                  <tr key={f.name} className="border-t border-stone-100">
                    <td className="py-1">{f.name}</td>
                    <td className="text-center">{f.today}</td>
                    <td className="text-center">{f.usual}</td>
                    <td className="text-amber-700">{FLAG_LABEL[f.flag]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {sales.unmatched.length > 0 && (
            <p className="rounded-xl bg-amber-50 p-2 text-sm text-amber-900">
              שמות בקופה שלא מצאנו בתפריט: {sales.unmatched.join(", ")}
            </p>
          )}
        </section>
      )}

      {(shift.transcript || shift.summary_text) && (
        <details className="rounded-2xl bg-white p-4 ring-1 ring-stone-200">
          <summary className="cursor-pointer font-bold text-stone-600">מה נאמר במשמרת</summary>
          {shift.summary_text && <p className="mt-2 whitespace-pre-wrap">{shift.summary_text}</p>}
          {shift.transcript && <p className="mt-2 whitespace-pre-wrap text-stone-600">🎤 {shift.transcript}</p>}
        </details>
      )}
    </>
  );
}
