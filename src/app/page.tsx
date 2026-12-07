import { Suspense } from "react";
import { BigLink } from "@/components/BigLink";
import { NotConnected } from "@/components/NotConnected";
import { SignOut } from "@/components/SignOut";
import { getMe } from "@/lib/me";
import { supabaseConfigured } from "@/lib/supabase/env";

export default function Home() {
  return (
    <div className="space-y-4">
      <Suspense fallback={<p className="pt-4 text-stone-400">טוען…</p>}>
        <HomeContent />
      </Suspense>
    </div>
  );
}

async function HomeContent() {
  if (!supabaseConfigured) {
    return (
      <>
        <h1 className="pt-4 text-3xl font-bold">שלום 👋</h1>
        <NotConnected />
        <Buttons owner />
      </>
    );
  }
  const me = await getMe();
  if (!me) {
    return (
      <>
        <h1 className="pt-4 text-3xl font-bold">שלום 👋</h1>
        <p className="rounded-2xl bg-white p-4 ring-1 ring-stone-200">
          המייל הזה עוד לא ברשימת הצוות של אף מסעדה. בקשו מבעל/ת המסעדה להוסיף אתכם.
        </p>
        <SignOut />
      </>
    );
  }
  return (
    <>
      <div className="flex items-baseline justify-between pt-4">
        <h1 className="text-3xl font-bold">שלום {me.name} 👋</h1>
        <SignOut />
      </div>
      <p className="text-stone-500">{me.restaurantName} · מה עושים עכשיו?</p>
      <Buttons owner={me.role === "owner"} />
    </>
  );
}

function Buttons({ owner }: { owner: boolean }) {
  return (
    <>
      <BigLink href="/close-shift" title="סגירת משמרת" hint="מקליטים או כותבים, ומצרפים את קובץ הקופה" />
      {owner && <BigLink href="/today" title="היום והזמנות" hint="סטטוס בוקר והזמנות לאישור" />}
      {owner && <BigLink href="/setup" title="הגדרות מסעדה" hint="תפריט, ספקים וצוות" />}
    </>
  );
}
