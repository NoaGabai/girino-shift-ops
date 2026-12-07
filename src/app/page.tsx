import { BigLink } from "@/components/BigLink";

export default function Home() {
  return (
    <div className="space-y-4">
      <h1 className="pt-4 text-3xl font-bold">שלום 👋</h1>
      <p className="text-stone-500">מה עושים עכשיו?</p>
      <BigLink href="/close-shift" title="סגירת משמרת" hint="מקליטים או כותבים, ומצרפים את קובץ הקופה" />
      <BigLink href="/today" title="היום והזמנות" hint="סטטוס בוקר והזמנות לאישור" />
      <BigLink href="/setup" title="הגדרות מסעדה" hint="תפריט, ספקים וצוות" />
    </div>
  );
}
