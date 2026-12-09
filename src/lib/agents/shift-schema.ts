import { z } from "zod";

// What the Shift Agent must return. Zod checks every answer before anything is saved.
export const REVIEW_REASONS = [
  "unknown_item",
  "unmatched_dish",
  "low_confidence",
  "quantity_anomaly",
  "quote_not_found",
] as const;

export const ITEM_TYPES = [
  "stock_alert",
  "returned_dish",
  "change_request",
  "compliment",
  "incident",
  "other",
] as const;

export const shiftItemSchema = z.object({
  type: z.enum(ITEM_TYPES),
  catalog_code: z.string().nullable().describe("Supplier catalog code (C001...). Only for stock_alert, only on a confident match."),
  dish_code: z.string().nullable().describe("Menu code (D001...). Only for items about a dish, only on a confident match."),
  mentioned_name: z.string().nullable().describe("The name exactly as the manager wrote it."),
  quantity: z.number().positive().nullable(),
  unit: z.string().nullable(),
  quantity_meaning: z.enum(["remaining", "requested", "count"]).nullable(),
  stock_level: z.enum(["out", "low"]).nullable(),
  original_quote: z.string().min(1).describe("Exact substring of the summary text."),
  summary_he: z.string().min(1),
  confidence: z.number().min(0).max(1),
  needs_review: z.boolean(),
  review_reasons: z.array(z.enum(REVIEW_REASONS)),
});

export const shiftOutputSchema = z.object({
  shift_context_he: z.string(),
  items: z.array(shiftItemSchema),
});

export type ShiftItem = z.infer<typeof shiftItemSchema>;
export type ShiftOutput = z.infer<typeof shiftOutputSchema>;
export type ReviewReason = (typeof REVIEW_REASONS)[number];
