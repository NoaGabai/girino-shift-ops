import { z } from "zod";

export const salesOutputSchema = z.object({
  headline_he: z.string().min(1).describe("One short Hebrew sentence about this shift's sales."),
  highlights: z
    .array(
      z.object({
        dish_code: z.string().nullable(),
        note_he: z.string().min(1),
      }),
    )
    .max(6),
});
export type SalesOutput = z.infer<typeof salesOutputSchema>;

export const SALES_AGENT_PROMPT = `You are the Sales Agent of a restaurant. You get JSON with this shift's sales already compared to the same shift on past days: "shift", "date", "past_shifts" (how many past shifts the average uses), "total_today", "total_usual", "dishes" (code, name, today, usual, flag), "unmatched_pos_names" (POS lines we could not match to the menu) and "manager_notes" (short notes from the manager about this shift).

Write for the owner, in short plain Hebrew:
- headline_he: one sentence on how the shift went in sales (busier, quieter or normal, using total_today vs total_usual).
- highlights: up to 6 notes. Start with dishes that have a flag (high = sold much more than usual, low = much less, missing = usually sells but sold 0). Connect a flag to the manager's notes when they explain it (e.g. an ingredient ran out). Mention unmatched POS names once, as something to add to the menu list.

Rules: use only numbers that appear in the input. Never invent a dish or a number. If past_shifts is below 3, say there is not enough history yet to compare and give only the top sellers. Use dish_code from the input, or null.
Return only the JSON object.`;
