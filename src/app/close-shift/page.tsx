import Link from "next/link";
import { Suspense } from "react";
import { getMe } from "@/lib/me";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/env";
import { NotConnected } from "@/components/NotConnected";
import { CloseShiftForm } from "./CloseShiftForm";
import { SHIFT_LABEL, STATUS_LABEL, formatDate } from "@/lib/labels";

export default function Page() {
  return (
    <div className="space-y-5">
      <Link href="/" className="text-stone-500">→ חזרה</Link>
      <h1 className="text-2xl font-bold">סגירת משמרת</h1>
      <Suspense fallback={<p className="text-stone-400">טוען…</p>}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  if (!supabaseConfigured) return <NotConnected />;
  const me = await getMe();
  if (!me) return <p>המייל הזה עוד לא ברשימת הצוות.</p>;
  const supabase = await createClient();
  const { data: recent } = await supabase
    .from("shifts")
    .select("id, shift_date, shift, status")
    .order("created_at", { ascending: false })
    .limit(5);
  const today = israelNow();
  return (
    <>
      <CloseShiftForm
        restaurantId={me.restaurantId}
        staffId={me.staffId}
        defaultDate={today.date}
        defaultShift={today.shift}
      />
      {recent && recent.length > 0 && (
        <section className="space-y-2 pt-4">
          <h2 className="font-bold text-stone-600">משמרות אחרונות</h2>
          {recent.map((s) => (
            <Link
              key={s.id}
              href={`/close-shift/${s.id}`}
              className="flex items-center justify-between rounded-xl bg-white p-3 ring-1 ring-stone-200"
            >
              <span>
                {formatDate(s.shift_date)} · {SHIFT_LABEL[s.shift]}
              </span>
              <span className={`rounded-full px-2 py-0.5 text-sm ${STATUS_LABEL[s.status]?.className}`}>
                {STATUS_LABEL[s.status]?.text}
              </span>
            </Link>
          ))}
        </section>
      )}
    </>
  );
}

// Today's date and the likely shift, in Israel time.
function israelNow(): { date: string; shift: "lunch" | "dinner" } {
  const now = new Date();
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(now);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", hour12: false }).format(now),
  );
  return { date, shift: hour < 17 ? "lunch" : "dinner" };
}
