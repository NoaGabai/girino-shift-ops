import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runAgent } from "../src/lib/agents/run-agent";
import { SHIFT_AGENT_PROMPT } from "../src/lib/agents/shift-prompt";
import { shiftOutputSchema } from "../src/lib/agents/shift-schema";
import { applyShiftGuardrails } from "../src/lib/agents/guardrails";
import { catalog, menu } from "./helpers";

// Runs the real Shift Agent on 10 Girino test shifts and scores it.
// Costs a few cents of Gemini, so it only runs with a key: GEMINI_API_KEY=... npm run eval
type Expected = { type: string; catalog_code: string | null; dish_code: string | null; quantity: number | null; review_reasons: string[] };
const cases = readdirSync("ai/fixtures")
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(`ai/fixtures/${f}`, "utf8")));

describe.skipIf(!process.env.GEMINI_API_KEY)("Shift Agent on 10 test shifts", () => {
  let found = 0;
  let total = 0;
  let extra = 0;

  for (const c of cases) {
    it(`${c.id}: ${c.description}`, async () => {
      const { output } = await runAgent("shift", SHIFT_AGENT_PROMPT, shiftOutputSchema, {
        catalog: catalog.map((x) => ({ code: x.code, name: x.name_he, aliases: x.aliases, unit: x.unit, usual_order_qty: x.usual_order_qty })),
        menu: menu.map((m) => ({ code: m.code, name: m.name_he, pos_name: m.pos_name, aliases: m.aliases, category: m.category })),
        shift: c.input,
      });
      const got = applyShiftGuardrails(output, { text: c.input.summary_text, catalog, menu }).items;
      const left = [...got];
      const misses: string[] = [];
      for (const e of c.expected as Expected[]) {
        const i = left.findIndex(
          (g) =>
            g.type === e.type &&
            g.catalog_code === e.catalog_code &&
            g.dish_code === e.dish_code &&
            (e.quantity === null || g.quantity === e.quantity) &&
            e.review_reasons.every((r) => g.review_reasons.includes(r as never)),
        );
        if (i >= 0) left.splice(i, 1);
        else misses.push(JSON.stringify(e));
      }
      total += c.expected.length;
      found += c.expected.length - misses.length;
      extra += left.length;
      if (misses.length || left.length) {
        console.log(`${c.id} missed:`, misses, "extra:", left.map((g) => `${g.type} ${g.catalog_code ?? g.dish_code ?? ""} ${g.summary_he}`));
      }
      // Hard rules: an anomaly or an unknown item must never pass silently.
      for (const e of c.expected as Expected[]) {
        for (const r of e.review_reasons.filter((r) => r !== "low_confidence")) {
          expect(got.some((g) => g.type === e.type && g.review_reasons.includes(r as never))).toBe(true);
        }
      }
    });
  }

  it("finds at least 85% of the expected facts", () => {
    console.log(`Shift Agent: ${found}/${total} facts found, ${extra} extra`);
    expect(found / total).toBeGreaterThanOrEqual(0.85);
  });
});
