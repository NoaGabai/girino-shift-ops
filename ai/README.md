# The agents

| Agent | What it does | Instructions | Checked by |
| --- | --- | --- | --- |
| Shift Agent | Reads the manager's summary (typed, or the Gemini transcript of the voice note) and splits it into facts: stock alerts, returned dishes, change requests, compliments, incidents | `src/lib/agents/shift-prompt.ts` | Zod schema `shift-schema.ts`, safety rules `guardrails.ts` |
| Sales Agent | Explains how the shift's sales compare with the same shift on past days | `src/lib/agents/sales-agent.ts` | Zod schema, and the numbers come from `src/lib/pos/compare.ts` (plain arithmetic, no AI) |
| Ops Agent | Drafts supplier orders (phase 4) | – | – |

Each agent runs as a Langflow flow when `LANGFLOW_URL` and its flow id (`LANGFLOW_SHIFT_FLOW_ID`, `LANGFLOW_SALES_FLOW_ID`) are set, and otherwise calls Gemini directly with the same instructions (`src/lib/agents/run-agent.ts`). The flows are exported to `ai/langflow/`.

## Safety rules (in our code, not in the AI)

- A requested amount above 3× the usual order goes to review, with the number kept as written.
- A catalog or menu code the AI invents is removed and sent to review.
- The quote must really appear in what the manager said.
- Confidence below 0.7 goes to review.
- Duplicate facts are kept once; `needs_review` always matches the reasons.

## Test shifts

`ai/fixtures/F01.json` … `F10.json`: 10 Hebrew end-of-shift summaries written against Girino's real menu and the generic supplier catalog, with the facts the agent should find (41 in total). They cover typos, voice-transcript text, English names, a 10× quantity, unknown items, a dish not on the menu, a quiet shift and vague complaints.

```bash
npm test                              # safety rules, POS reader, sales comparison (no AI, free)
GEMINI_API_KEY=... npm run eval       # runs the real Shift Agent on the 10 shifts and scores it
```
