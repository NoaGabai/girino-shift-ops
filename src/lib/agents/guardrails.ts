import type { CatalogItem, MenuItem } from "./types";
import type { ReviewReason, ShiftItem, ShiftOutput } from "./shift-schema";

// Safety rules. They run in our code after every AI answer, so they hold
// no matter what the model returns. The AI never gets the final word.

export const ANOMALY_FACTOR = 3; // a requested amount above 3x the usual order goes to review
export const MIN_CONFIDENCE = 0.7;

export type CheckedItem = ShiftItem & {
  catalog_item_id: string | null;
  menu_item_id: string | null;
};

export type CheckedShift = {
  shift_context_he: string;
  items: CheckedItem[];
  status: "parsed" | "needs_review";
};

// Spaces, quotes and punctuation differ between a voice transcript and the AI's copy.
const squash = (s: string) =>
  s
    .normalize("NFC")
    .replace(/[֑-ׇ]/g, "") // Hebrew vowel marks
    .replace(/[״"׳'`’]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

export function applyShiftGuardrails(
  output: ShiftOutput,
  ctx: { text: string; catalog: CatalogItem[]; menu: MenuItem[] },
): CheckedShift {
  const catalogByCode = new Map(ctx.catalog.map((c) => [c.code, c]));
  const menuByCode = new Map(ctx.menu.map((m) => [m.code, m]));
  const text = squash(ctx.text);
  const seen = new Set<string>();
  const items: CheckedItem[] = [];

  for (const raw of output.items) {
    const reasons = new Set<ReviewReason>(raw.review_reasons);
    const item = { ...raw };

    // 1. A stock alert is about a raw material; everything else is about a dish.
    if (item.type === "stock_alert") {
      item.dish_code = null;
      if (!item.stock_level) item.stock_level = "low";
    } else {
      item.catalog_code = null;
      item.stock_level = null;
    }

    // 2. Codes must exist. An invented code is dropped and sent to review.
    const catalog = item.catalog_code ? catalogByCode.get(item.catalog_code) : undefined;
    if (item.catalog_code && !catalog) {
      item.catalog_code = null;
      reasons.add("unknown_item");
    }
    if (item.type === "stock_alert" && !catalog) reasons.add("unknown_item");

    const dish = item.dish_code ? menuByCode.get(item.dish_code) : undefined;
    if (item.dish_code && !dish) {
      item.dish_code = null;
      reasons.add("unmatched_dish");
    }
    if ((item.type === "returned_dish" || item.type === "change_request") && !dish) reasons.add("unmatched_dish");

    // 3. The quote must really be in what the manager said.
    if (!text.includes(squash(item.original_quote))) reasons.add("quote_not_found");

    // 4. Low confidence goes to review.
    if (item.confidence < MIN_CONFIDENCE) reasons.add("low_confidence");

    // 5. Quantity checks: no quantity means no unit or meaning.
    if (item.quantity === null) {
      item.unit = null;
      item.quantity_meaning = null;
    }
    // A requested amount far above the usual order is kept as written but flagged.
    if (
      catalog &&
      item.quantity !== null &&
      item.quantity_meaning === "requested" &&
      catalog.usual_order_qty &&
      item.quantity > ANOMALY_FACTOR * catalog.usual_order_qty
    ) {
      reasons.add("quantity_anomaly");
    }

    // 6. The same fact twice is kept once.
    const key = [item.type, item.catalog_code, item.dish_code, squash(item.original_quote)].join("|");
    if (seen.has(key)) continue;
    seen.add(key);

    item.review_reasons = [...reasons];
    item.needs_review = item.review_reasons.length > 0;
    items.push({ ...item, catalog_item_id: catalog?.id ?? null, menu_item_id: dish?.id ?? null });
  }

  return {
    shift_context_he: output.shift_context_he,
    items,
    status: items.some((i) => i.needs_review) ? "needs_review" : "parsed",
  };
}
