import "server-only";
import { createAdminClient } from "./supabase/admin";
import { transcribe } from "./agents/gemini";
import { runAgent } from "./agents/run-agent";
import { SHIFT_AGENT_PROMPT } from "./agents/shift-prompt";
import { shiftOutputSchema } from "./agents/shift-schema";
import { applyShiftGuardrails } from "./agents/guardrails";
import { SALES_AGENT_PROMPT, salesOutputSchema } from "./agents/sales-agent";
import type { CatalogItem, MenuItem, ShiftName } from "./agents/types";
import { mapPosRows, readTable, type PosColumns } from "./pos/parse";
import { compareSales, type SaleRow } from "./pos/compare";

const BUCKET = "shift-files";

// The whole close-shift pipeline for one shift:
// voice → transcript → Shift Agent → safety rules → shift items;
// POS file → sales rows → comparison → Sales Agent.
export async function processShift(shiftId: string) {
  const db = createAdminClient();
  const { data: shift, error } = await db.from("shifts").select("*").eq("id", shiftId).single();
  if (error || !shift) throw new Error("Shift not found");

  await db.from("shifts").update({ status: "processing", error: null }).eq("id", shiftId);

  try {
    const rid = shift.restaurant_id as string;
    const [{ data: catalog }, { data: menu }, { data: restaurant }] = await Promise.all([
      db.from("catalog_items").select("id, code, name_he, aliases, unit, usual_order_qty").eq("restaurant_id", rid).eq("active", true),
      db.from("menu_items").select("id, code, name_he, pos_name, aliases, category").eq("restaurant_id", rid).eq("active", true),
      db.from("restaurants").select("pos_columns").eq("id", rid).single(),
    ]);
    const cat = (catalog ?? []) as CatalogItem[];
    const men = (menu ?? []) as MenuItem[];

    // 1. Voice note → transcript (Gemini).
    let transcript: string | null = shift.transcript;
    if (shift.voice_path && !transcript) {
      const audio = await download(db, shift.voice_path);
      transcript = await transcribe(audio, shift.voice_mime || "audio/webm");
      await db.from("shifts").update({ transcript }).eq("id", shiftId);
    }
    const text = [shift.summary_text, transcript].filter(Boolean).join("\n");

    // 2. Shift Agent → safety rules → shift items.
    let status: "parsed" | "needs_review" = "parsed";
    let context = "";
    const notes: string[] = [];
    await db.from("shift_items").delete().eq("shift_id", shiftId);
    if (text.trim()) {
      const { output } = await runAgent("shift", SHIFT_AGENT_PROMPT, shiftOutputSchema, {
        catalog: cat.map((c) => ({ code: c.code, name: c.name_he, aliases: c.aliases, unit: c.unit, usual_order_qty: c.usual_order_qty })),
        menu: men.map((m) => ({ code: m.code, name: m.name_he, pos_name: m.pos_name, aliases: m.aliases, category: m.category })),
        shift: { date: shift.shift_date, shift: shift.shift, summary_text: text },
      });
      const checked = applyShiftGuardrails(output, { text, catalog: cat, menu: men });
      status = checked.status;
      context = checked.shift_context_he;
      notes.push(...checked.items.map((i) => i.summary_he));
      if (checked.items.length) {
        const { error: insErr } = await db.from("shift_items").insert(
          checked.items.map((i) => ({
            restaurant_id: rid,
            shift_id: shiftId,
            type: i.type,
            menu_item_id: i.menu_item_id,
            catalog_item_id: i.catalog_item_id,
            mentioned_name: i.mentioned_name,
            quantity: i.quantity,
            unit: i.unit,
            quantity_meaning: i.quantity_meaning,
            stock_level: i.stock_level,
            quote: i.original_quote,
            summary_he: i.summary_he,
            confidence: i.confidence,
            needs_review: i.needs_review,
            review_reasons: i.review_reasons,
          })),
        );
        if (insErr) throw new Error(`Saving items failed: ${insErr.message}`);
      }
    }

    // 3. POS file → sales rows → comparison → Sales Agent.
    let salesInsights = null;
    if (shift.pos_path) {
      const file = await download(db, shift.pos_path);
      const table = await readTable(file, shift.pos_path);
      const pos = mapPosRows(table, restaurant?.pos_columns as PosColumns, men, {
        date: shift.shift_date,
        shift: shift.shift as ShiftName,
      });
      await db.from("sales").delete().eq("shift_id", shiftId);
      const { error: salesErr } = await db.from("sales").insert(
        pos.lines.map((l) => ({
          restaurant_id: rid,
          shift_id: shiftId,
          sale_date: l.sale_date,
          shift: l.shift,
          pos_item_name: l.pos_item_name,
          menu_item_id: l.menu_item_id,
          quantity: l.quantity,
          amount_ils: l.amount_ils,
          unmatched: !l.menu_item_id,
        })),
      );
      if (salesErr) throw new Error(`Saving sales failed: ${salesErr.message}`);

      const since = new Date(new Date(shift.shift_date).getTime() - 28 * 864e5).toISOString().slice(0, 10);
      const { data: history } = await db
        .from("sales")
        .select("sale_date, shift, menu_item_id, quantity")
        .eq("restaurant_id", rid)
        .gte("sale_date", since)
        .lt("sale_date", shift.shift_date);
      const comparison = compareSales(pos.lines, (history ?? []) as SaleRow[], shift.shift, shift.shift_date);
      const byId = new Map(men.map((m) => [m.id, m]));
      const dishes = comparison.dishes
        .filter((d) => d.flag || d.today > 0)
        .slice(0, 40)
        .map((d) => ({ code: byId.get(d.menu_item_id)?.code, name: byId.get(d.menu_item_id)?.name_he, today: d.today, usual: d.usual, flag: d.flag }));

      const { output: sales } = await runAgent("sales", SALES_AGENT_PROMPT, salesOutputSchema, {
        shift: shift.shift,
        date: shift.shift_date,
        past_shifts: comparison.pastShifts,
        total_today: comparison.totalToday,
        total_usual: comparison.totalUsual,
        dishes,
        unmatched_pos_names: pos.unmatched,
        manager_notes: notes,
      });
      // Safety rule: a dish code the agent mentions must be one we gave it.
      const codes = new Set(dishes.map((d) => d.code));
      sales.highlights = sales.highlights.map((h) => ({ ...h, dish_code: h.dish_code && codes.has(h.dish_code) ? h.dish_code : null }));

      salesInsights = { ...sales, comparison: { ...comparison, dishes: comparison.dishes.slice(0, 60) }, unmatched: pos.unmatched, lines: pos.lines.length };
      if (pos.unmatched.length) status = "needs_review";
    }

    await db
      .from("shifts")
      .update({ status, shift_context_he: context, sales_insights: salesInsights, processed_at: new Date().toISOString(), error: null })
      .eq("id", shiftId);
    return { status };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await db.from("shifts").update({ status: "failed", error: message }).eq("id", shiftId);
    throw e;
  }
}

async function download(db: ReturnType<typeof createAdminClient>, path: string) {
  const { data, error } = await db.storage.from(BUCKET).download(path);
  if (error || !data) throw new Error(`Could not read file ${path}`);
  return Buffer.from(await data.arrayBuffer());
}
