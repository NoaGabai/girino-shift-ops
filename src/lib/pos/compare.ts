import type { ShiftName } from "../agents/types";

export type SaleRow = { sale_date: string; shift: ShiftName | null; menu_item_id: string | null; quantity: number };

export type DishComparison = {
  menu_item_id: string;
  today: number;
  usual: number | null; // average over past shifts of the same kind
  flag: "high" | "low" | "missing" | null;
};

export type SalesComparison = {
  pastShifts: number;
  totalToday: number;
  totalUsual: number | null;
  dishes: DishComparison[];
};

export const MIN_HISTORY = 3; // fewer past shifts than this: no flags, not enough to compare
const HIGH = 2; // sold 2x the usual or more
const LOW = 0.4; // sold 40% of the usual or less
const MIN_USUAL = 2; // ignore dishes that usually sell almost nothing

// Plain arithmetic, no AI: how this shift's sales compare with the same shift on past days.
export function compareSales(
  today: { menu_item_id: string | null; quantity: number }[],
  history: SaleRow[],
  shift: ShiftName,
  date: string,
): SalesComparison {
  const past = history.filter((r) => r.shift === shift && r.sale_date < date);
  const pastDates = new Set(past.map((r) => r.sale_date));
  const n = pastDates.size;

  const sum = (rows: { menu_item_id: string | null; quantity: number }[]) => {
    const m = new Map<string, number>();
    for (const r of rows) if (r.menu_item_id) m.set(r.menu_item_id, (m.get(r.menu_item_id) ?? 0) + r.quantity);
    return m;
  };
  const todayBy = sum(today);
  const pastBy = sum(past);

  const ids = new Set([...todayBy.keys(), ...pastBy.keys()]);
  const dishes: DishComparison[] = [];
  for (const id of ids) {
    const t = todayBy.get(id) ?? 0;
    const usual = n > 0 ? (pastBy.get(id) ?? 0) / n : null;
    let flag: DishComparison["flag"] = null;
    if (n >= MIN_HISTORY && usual !== null && usual >= MIN_USUAL) {
      if (t === 0) flag = "missing";
      else if (t >= HIGH * usual) flag = "high";
      else if (t <= LOW * usual) flag = "low";
    }
    dishes.push({ menu_item_id: id, today: t, usual: usual === null ? null : Math.round(usual * 10) / 10, flag });
  }
  dishes.sort((a, b) => b.today - a.today);

  const totalToday = today.reduce((s, r) => s + r.quantity, 0);
  const totalUsual = n > 0 ? Math.round((past.reduce((s, r) => s + r.quantity, 0) / n) * 10) / 10 : null;
  return { pastShifts: n, totalToday, totalUsual, dishes };
}
