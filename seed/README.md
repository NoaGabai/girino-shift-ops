# Seed data (Dec 7, 2026)

| File | What it is | Real or generic |
| --- | --- | --- |
| `menu.csv` | Girino's menu: 109 dishes in 15 categories, from Noa's menu file | **Real** (prices as on the menu; 12 dishes have a price that depends on the choice) |
| `suppliers.csv` | 6 suppliers with minimum order, delivery days, cutoff and contact details | **Generic**. Names, emails (`.example`) and phones are placeholders |
| `supplier_catalog.csv` | 42 raw materials with aliases (Hebrew, English, Japanese), unit and usual order quantity, each linked to a supplier | **Generic**, guessed from the menu's ingredients |
| `pos_sample_generic_2026-11-30_to_2026-12-06.csv` | One week of sales per shift (lunch/dinner): date, shift, item name, quantity, amount | **Generic, made up**. Not real sales. Includes one item that is not on the menu ("מנת שף מיוחדת", Dec 5 dinner) to test the unmatched-dish flag |

Notes
- `pos_name` in the menu equals the Hebrew dish name for now. When the real POS export arrives, put the POS spelling there.
- `aliases` in the menu is empty; the AI matches typos and English/Japanese spellings, and staff can add aliases later.
- Dishes with a variable price get 60 ₪ per unit in the generic POS sample.
- Replace the generic files with real ones whenever they are available; the app reads the same columns.
