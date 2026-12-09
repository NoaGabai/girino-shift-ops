import { getMe } from "@/lib/me";
import { createAdminClient } from "@/lib/supabase/admin";
import { mapPosRows, readTable, type PosColumns } from "@/lib/pos/parse";
import type { MenuItem } from "@/lib/agents/types";

// Owner uploads past POS exports, so the Sales Agent has something to compare with.
export async function POST(req: Request) {
  const me = await getMe();
  if (!me || me.role !== "owner") return Response.json({ error: "רק בעלים יכולים לייבא" }, { status: 403 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "לא נבחר קובץ" }, { status: 400 });

  try {
    const db = createAdminClient();
    const rid = me.restaurantId;
    const [{ data: menu }, { data: restaurant }] = await Promise.all([
      db.from("menu_items").select("id, code, name_he, pos_name, aliases, category").eq("restaurant_id", rid),
      db.from("restaurants").select("pos_columns").eq("id", rid).single(),
    ]);
    const table = await readTable(Buffer.from(await file.arrayBuffer()), file.name);
    const pos = mapPosRows(table, restaurant?.pos_columns as PosColumns, (menu ?? []) as MenuItem[], null);

    // Importing the same days again replaces them instead of doubling.
    const dates = [...new Set(pos.lines.map((l) => l.sale_date!))];
    await db.from("sales").delete().eq("restaurant_id", rid).is("shift_id", null).in("sale_date", dates);
    for (let i = 0; i < pos.lines.length; i += 500) {
      const { error } = await db.from("sales").insert(
        pos.lines.slice(i, i + 500).map((l) => ({
          restaurant_id: rid,
          sale_date: l.sale_date,
          shift: l.shift,
          pos_item_name: l.pos_item_name,
          menu_item_id: l.menu_item_id,
          quantity: l.quantity,
          amount_ils: l.amount_ils,
          unmatched: !l.menu_item_id,
        })),
      );
      if (error) throw new Error(error.message);
    }
    return Response.json({ lines: pos.lines.length, days: dates.length, unmatched: pos.unmatched });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "failed" }, { status: 400 });
  }
}
