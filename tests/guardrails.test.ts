import { describe, expect, it } from "vitest";
import { applyShiftGuardrails } from "../src/lib/agents/guardrails";
import type { ShiftItem } from "../src/lib/agents/shift-schema";
import { catalog, menu } from "./helpers";

const base: ShiftItem = {
  type: "stock_alert",
  catalog_code: "C001",
  dish_code: null,
  mentioned_name: "סלמון",
  quantity: null,
  unit: null,
  quantity_meaning: null,
  stock_level: "low",
  original_quote: "הסלמון כמעט נגמר",
  summary_he: "סלמון: כמעט נגמר",
  confidence: 0.95,
  needs_review: false,
  review_reasons: [],
};
const run = (text: string, items: Partial<ShiftItem>[]) =>
  applyShiftGuardrails(
    { shift_context_he: "", items: items.map((i) => ({ ...base, ...i })) },
    { text, catalog, menu },
  );

describe("safety rules", () => {
  it("passes a clean item and links the database id", () => {
    const r = run("ערב טוב. הסלמון כמעט נגמר.", [{}]);
    expect(r.status).toBe("parsed");
    expect(r.items[0].catalog_item_id).toBe("uuid-C001");
    expect(r.items[0].needs_review).toBe(false);
  });

  it("flags a requested quantity above 3x the usual order, and keeps the number", () => {
    const q = "צריך להזמין 200 קילו סלמון";
    const r = run(q, [{ original_quote: q, quantity: 200, unit: "kg", quantity_meaning: "requested" }]);
    expect(r.items[0].quantity).toBe(200);
    expect(r.items[0].review_reasons).toContain("quantity_anomaly");
    expect(r.status).toBe("needs_review");
  });

  it("does not flag a normal requested quantity", () => {
    const q = "צריך להזמין 50 קילו אורז";
    const r = run(q, [{ catalog_code: "C012", original_quote: q, quantity: 50, unit: "kg", quantity_meaning: "requested" }]);
    expect(r.items[0].review_reasons).toEqual([]);
  });

  it("drops an invented catalog code and sends it to review", () => {
    const r = run("הסלמון כמעט נגמר", [{ catalog_code: "C999" }]);
    expect(r.items[0].catalog_code).toBeNull();
    expect(r.items[0].catalog_item_id).toBeNull();
    expect(r.items[0].review_reasons).toContain("unknown_item");
  });

  it("drops an invented dish code", () => {
    const q = "ביקשו ראמן";
    const r = run(q, [{ type: "change_request", catalog_code: null, dish_code: "D999", stock_level: null, original_quote: q }]);
    expect(r.items[0].dish_code).toBeNull();
    expect(r.items[0].review_reasons).toContain("unmatched_dish");
  });

  it("flags a quote that is not in the summary", () => {
    const r = run("הכל היה בסדר", [{}]);
    expect(r.items[0].review_reasons).toContain("quote_not_found");
  });

  it("accepts a quote that differs only in spaces or quote marks", () => {
    const r = run('נגמר   הג׳ינג׳ר', [{ catalog_code: "C015", original_quote: "נגמר הג'ינג'ר" }]);
    expect(r.items[0].review_reasons).toEqual([]);
  });

  it("sends low confidence to review", () => {
    const r = run("הסלמון כמעט נגמר", [{ confidence: 0.5 }]);
    expect(r.items[0].review_reasons).toEqual(["low_confidence"]);
  });

  it("clears a dish code from a stock alert and a catalog code from a dish item", () => {
    const r = run("הסלמון כמעט נגמר. מחמאות על הגיוזה", [
      { dish_code: "D006" },
      { type: "compliment", catalog_code: "C001", dish_code: "D006", stock_level: "low", original_quote: "מחמאות על הגיוזה" },
    ]);
    expect(r.items[0].dish_code).toBeNull();
    expect(r.items[1].catalog_code).toBeNull();
    expect(r.items[1].stock_level).toBeNull();
    expect(r.items[1].menu_item_id).toBe("uuid-D006");
  });

  it("removes a duplicate fact", () => {
    const r = run("הסלמון כמעט נגמר", [{}, {}]);
    expect(r.items).toHaveLength(1);
  });

  it("makes needs_review match the reasons, whatever the AI said", () => {
    const r = run("הסלמון כמעט נגמר", [{ needs_review: true, review_reasons: [] }]);
    expect(r.items[0].needs_review).toBe(false);
  });
});
