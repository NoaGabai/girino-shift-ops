import Link from "next/link";
import { Suspense } from "react";
import { NotConnected } from "@/components/NotConnected";
import { ImportSales } from "@/components/ImportSales";
import { getMe } from "@/lib/me";
import { supabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export default function SetupPage() {
  return (
    <div className="space-y-4">
      <Link href="/" className="text-stone-500">→ חזרה</Link>
      <h1 className="text-2xl font-bold">הגדרות מסעדה</h1>
      <Suspense fallback={<p className="text-stone-400">טוען…</p>}>
        <SetupContent />
      </Suspense>
    </div>
  );
}

async function SetupContent() {
  if (!supabaseConfigured) return <NotConnected />;
  const me = await getMe();
  if (!me) return <p>אין לכם גישה למסעדה.</p>;

  const supabase = await createClient();
  const [menu, suppliers, catalog] = await Promise.all([
    supabase.from("menu_items").select("code, category, name_he, price_ils, price_varies").order("code"),
    supabase.from("suppliers").select("code, name, min_order_ils, delivery_days").order("code"),
    supabase.from("catalog_items").select("id", { count: "exact", head: true }),
  ]);

  const byCategory = new Map<string, { code: string; name_he: string; price_ils: number | null; price_varies: boolean }[]>();
  for (const dish of menu.data ?? []) {
    const list = byCategory.get(dish.category ?? "") ?? [];
    list.push(dish);
    byCategory.set(dish.category ?? "", list);
  }

  return (
    <>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat n={menu.data?.length ?? 0} label="מנות" />
        <Stat n={suppliers.data?.length ?? 0} label="ספקים" />
        <Stat n={catalog.count ?? 0} label="חומרי גלם" />
      </div>
      <p className="text-sm text-stone-500">העלאת רשימות חדשות ובחירת עמודות הקופה יגיעו בקרוב. כרגע מוצגות הרשימות שנטענו.</p>
      {me.role === "owner" && <ImportSales />}

      <section className="space-y-2">
        <h2 className="text-xl font-bold">ספקים</h2>
        <ul className="divide-y divide-stone-100 rounded-2xl bg-white ring-1 ring-stone-200">
          {(suppliers.data ?? []).map((s) => (
            <li key={s.code} className="p-3">
              <div className="font-medium">{s.name}</div>
              <div className="text-sm text-stone-500">מינימום ₪{s.min_order_ils} · אספקה בימים {s.delivery_days}</div>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-bold">תפריט</h2>
        {[...byCategory.entries()].map(([category, dishes]) => (
          <details key={category} className="rounded-2xl bg-white ring-1 ring-stone-200">
            <summary className="cursor-pointer p-3 font-medium">{category} ({dishes.length})</summary>
            <ul className="divide-y divide-stone-100 px-3 pb-2">
              {dishes.map((d) => (
                <li key={d.code} className="flex justify-between py-2">
                  <span>{d.name_he}</span>
                  <span className="text-stone-500">{d.price_varies ? "משתנה" : `₪${d.price_ils}`}</span>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </section>
    </>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 ring-1 ring-stone-200">
      <div className="text-2xl font-bold">{n}</div>
      <div className="text-sm text-stone-500">{label}</div>
    </div>
  );
}
