import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { mapPosRows, parseDate, parseShift, readTable } from "../src/lib/pos/parse";
import { compareSales } from "../src/lib/pos/compare";
import { menu } from "./helpers";

const columns = { date: "תאריך", shift: "משמרת", item: "שם פריט", qty: "כמות", amount: "סכום" };
const sample = "seed/pos_sample_generic_2026-11-30_to_2026-12-06.csv";

describe("POS reader", () => {
  it("reads dates and shift names", () => {
    expect(parseDate("30/11/2026")).toBe("2026-11-30");
    expect(parseDate("1.12.26")).toBe("2026-12-01");
    expect(parseDate("2026-12-01")).toBe("2026-12-01");
    expect(parseShift("צהריים")).toBe("lunch");
    expect(parseShift("ערב")).toBe("dinner");
  });

  it("keeps only the chosen shift from a week-long file and matches every line to the menu", async () => {
    const table = await readTable(readFileSync(sample), "pos.csv");
    const r = mapPosRows(table, columns, menu, { date: "2026-12-01", shift: "dinner" });
    expect(r.lines.length).toBeGreaterThan(20);
    expect(r.lines.every((l) => l.sale_date === "2026-12-01" && l.shift === "dinner")).toBe(true);
    expect(r.unmatched).toEqual([]);
    expect(r.skippedOtherShifts).toBe(r.totalRows - r.lines.length);
  });

  it("lists POS names that are not on the menu", () => {
    const table = [["שם פריט", "כמות"], ["גיוזה", "3"], ["ראמן", "1"]];
    const r = mapPosRows(table, columns, menu, { date: "2026-12-09", shift: "dinner" });
    expect(r.lines[0].menu_code).toBe("D006");
    expect(r.unmatched).toEqual(["ראמן"]);
  });

  it("matches names with different quote marks", () => {
    const table = [["שם פריט", "כמות"], ['צ"וקי', "1"], ["צ׳וקי", "1"]];
    const r = mapPosRows(table, columns, menu, { date: "2026-12-09", shift: "dinner" });
    expect(r.lines.map((l) => l.menu_code)).toEqual(["D033", "D033"]);
  });

  it("explains missing columns in Hebrew", () => {
    expect(() => mapPosRows([["a", "b"], ["1", "2"]], columns, menu, { date: "2026-12-09", shift: "dinner" })).toThrow(/חסרות/);
  });

  it("says so when the file has no lines for the chosen shift", async () => {
    const table = await readTable(readFileSync(sample), "pos.csv");
    expect(() => mapPosRows(table, columns, menu, { date: "2027-01-01", shift: "dinner" })).toThrow(/אין שורות/);
  });
});

describe("sales comparison", () => {
  const history = [1, 2, 3, 4].flatMap((d) => [
    { sale_date: `2026-12-0${d}`, shift: "dinner" as const, menu_item_id: "a", quantity: 10 },
    { sale_date: `2026-12-0${d}`, shift: "dinner" as const, menu_item_id: "b", quantity: 5 },
    { sale_date: `2026-12-0${d}`, shift: "lunch" as const, menu_item_id: "a", quantity: 100 },
  ]);

  it("flags high, low and missing dishes against the same shift", () => {
    const r = compareSales([{ menu_item_id: "a", quantity: 25 }], history, "dinner", "2026-12-08");
    expect(r.pastShifts).toBe(4);
    expect(r.dishes.find((d) => d.menu_item_id === "a")).toMatchObject({ usual: 10, flag: "high" });
    expect(r.dishes.find((d) => d.menu_item_id === "b")).toMatchObject({ today: 0, flag: "missing" });
  });

  it("does not flag anything with too little history", () => {
    const r = compareSales([{ menu_item_id: "a", quantity: 50 }], history.slice(0, 3), "dinner", "2026-12-08");
    expect(r.dishes.every((d) => d.flag === null)).toBe(true);
  });
});
