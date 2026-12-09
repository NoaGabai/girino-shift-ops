// The restaurant data the agents work with. Codes (C001, D001) are what the AI sees;
// ids (uuid) are what the database stores.
export type CatalogItem = {
  id: string;
  code: string;
  name_he: string;
  aliases: string[];
  unit: string;
  usual_order_qty: number | null;
};

export type MenuItem = {
  id: string;
  code: string;
  name_he: string;
  pos_name: string | null;
  aliases: string[];
  category: string | null;
};

export type ShiftName = "lunch" | "dinner";
