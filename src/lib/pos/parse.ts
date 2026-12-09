import Papa from "papaparse";
import readXlsxFile from "read-excel-file/node";
import type { MenuItem, ShiftName } from "../agents/types";

// Which POS column holds what. Each restaurant sets its own names (restaurants.pos_columns).
export type PosColumns = { date?: string; shift?: string; item: string; qty: string; amount?: string };

export type PosLine = {
  sale_date: string | null; // YYYY-MM-DD
  shift: ShiftName | null;
  pos_item_name: string;
  quantity: number;
  amount_ils: number | null;
  menu_item_id: string | null;
  menu_code: string | null;
};

export type PosResult = {
  lines: PosLine[]; // only the lines for this shift
  unmatched: string[]; // POS names we could not match to the menu
  skippedOtherShifts: number;
  totalRows: number;
};

// Reads a CSV or Excel file into rows of text.
export async function readTable(file: Buffer, fileName: string): Promise<string[][]> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".xlsx")) {
    const sheets = await readXlsxFile(file);
    const rows = sheets[0]?.data ?? [];
    return rows.map((r) => r.map((c) => (c instanceof Date ? isoDate(c) : c === null ? "" : String(c))));
  }
  if (lower.endsWith(".xls")) throw new Error("קובץ xls ישן לא נתמך. יש לשמור כ-xlsx או CSV.");
  const text = new TextDecoder("utf-8").decode(file).replace(/^﻿/, "");
  const parsed = Papa.parse<string[]>(text, { skipEmptyLines: true });
  return parsed.data;
}

const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// "30/11/2026", "30.11.26", "2026-11-30" → "2026-11-30"
export function parseDate(s: string): string | null {
  const t = s.trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = t.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})$/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}

export function parseShift(s: string): ShiftName | null {
  const t = s.trim().toLowerCase();
  if (/צהר|בוקר|lunch|morning|day/.test(t)) return "lunch";
  if (/ערב|לילה|dinner|evening|night/.test(t)) return "dinner";
  return null;
}

const num = (s: string | undefined) => {
  if (s === undefined) return null;
  const n = Number(String(s).replace(/[₪,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
};

export const normalizeName = (s: string) =>
  s
    .normalize("NFC")
    .replace(/[֑-ׇ]/g, "")
    .replace(/[״"׳'`’]/g, "")
    .replace(/[()\-–_.]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

// Matches POS names to dishes by POS name, menu name or alias (ignoring quotes, spaces, case).
export function buildMenuMatcher(menu: MenuItem[]) {
  const byName = new Map<string, MenuItem>();
  for (const m of menu) {
    for (const n of [m.pos_name, m.name_he, ...m.aliases]) {
      if (n && !byName.has(normalizeName(n))) byName.set(normalizeName(n), m);
    }
  }
  return (posName: string) => byName.get(normalizeName(posName)) ?? null;
}

export function mapPosRows(
  table: string[][],
  columns: PosColumns,
  menu: MenuItem[],
  want: { date: string; shift: ShiftName } | null, // null = keep every line (importing history)
): PosResult {
  if (table.length < 2) throw new Error("קובץ הקופה ריק.");
  const header = table[0].map((h) => h.trim());
  const col = (name?: string) => (name ? header.indexOf(name.trim()) : -1);
  const iItem = col(columns.item);
  const iQty = col(columns.qty);
  if (iItem < 0 || iQty < 0) {
    throw new Error(`בקובץ הקופה חסרות העמודות "${columns.item}" ו/או "${columns.qty}". העמודות שנמצאו: ${header.join(", ")}`);
  }
  const iDate = col(columns.date);
  const iShift = col(columns.shift);
  const iAmount = col(columns.amount);
  const match = buildMenuMatcher(menu);

  const lines: PosLine[] = [];
  const unmatched = new Set<string>();
  let skipped = 0;
  for (const row of table.slice(1)) {
    const name = (row[iItem] ?? "").trim();
    const qty = num(row[iQty]);
    if (!name || qty === null) continue;
    const sale_date = iDate >= 0 ? parseDate(row[iDate] ?? "") : null;
    const shift = iShift >= 0 ? parseShift(row[iShift] ?? "") : null;
    // A file may hold a whole week: keep only this shift's lines.
    if (want && ((sale_date && sale_date !== want.date) || (shift && shift !== want.shift))) {
      skipped++;
      continue;
    }
    const dish = match(name);
    if (!dish) unmatched.add(name);
    lines.push({
      sale_date: sale_date ?? want?.date ?? null,
      shift: shift ?? want?.shift ?? null,
      pos_item_name: name,
      quantity: qty,
      amount_ils: iAmount >= 0 ? num(row[iAmount]) : null,
      menu_item_id: dish?.id ?? null,
      menu_code: dish?.code ?? null,
    });
  }
  if (!want && lines.some((l) => !l.sale_date)) {
    throw new Error(`לייבוא היסטוריה צריך עמודת תאריך ("${columns.date ?? "תאריך"}") בכל שורה.`);
  }
  if (lines.length === 0 && skipped > 0) {
    throw new Error("בקובץ הקופה אין שורות לתאריך ולמשמרת שנבחרו.");
  }
  return { lines, unmatched: [...unmatched], skippedOtherShifts: skipped, totalRows: table.length - 1 };
}
