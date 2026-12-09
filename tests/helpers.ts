import { readFileSync } from "node:fs";
import Papa from "papaparse";
import type { CatalogItem, MenuItem } from "../src/lib/agents/types";

// The real seed lists (menu.csv, supplier_catalog.csv), shaped like the database rows.
const csv = (path: string) =>
  Papa.parse<Record<string, string>>(readFileSync(path, "utf8").replace(/^﻿/, ""), { header: true, skipEmptyLines: true }).data;

export const menu: MenuItem[] = csv("seed/menu.csv").map((r) => ({
  id: `uuid-${r.dish_id}`,
  code: r.dish_id,
  name_he: r.name_he,
  pos_name: r.pos_name || null,
  aliases: r.aliases ? r.aliases.split("|") : [],
  category: r.category,
}));

export const catalog: CatalogItem[] = csv("seed/supplier_catalog.csv").map((r) => ({
  id: `uuid-${r.item_id}`,
  code: r.item_id,
  name_he: r.item_name_he,
  aliases: r.aliases ? r.aliases.split("|") : [],
  unit: r.unit,
  usual_order_qty: r.usual_order_qty ? Number(r.usual_order_qty) : null,
}));
