# Shift Agent: prompt, schema and test fixtures

Draft for PRD items 3 (prompt file) and 6 (test fixtures), Shift Agent only.

| File | What it is |
| --- | --- |
| `prompts/shift_agent.md` | System prompt: role, types, matching rules, quantities, guardrails, one worked example. Fill `{{CATALOG_JSON}}`, `{{MENU_JSON}}`, `{{SHIFT_JSON}}`. |
| `prompts/shift_agent.schema.json` | JSON Schema (draft 2020-12) for the agent's output. One item = one Shift Items row. |
| `fixtures/placeholder_catalog_menu.json` | **PLACEHOLDER** catalog (14 items, 4 suppliers) and menu (12 dishes). Every id has `PH` in it. Replace with Girino's real lists on day 1. |
| `fixtures/cases/F01.json` … `F10.json` | 10 end-of-shift notes (`input`) with the expected parse (`expected`). |
| `tools/check_fixtures.py` | Validates the fixtures; with `--actual DIR` it also scores real agent outputs. |

## What the 10 cases cover

| Case | Shift | Tests |
| --- | --- | --- |
| F01 | dinner | Clean baseline: low/out stock, a return, a change request with a count, a compliment |
| F02 | lunch | Typos (סלמן, טונא), "!!", a return with a count |
| F03 | dinner | **10× quantity**: 200 kg salmon vs usual 20 |
| F04 | dinner | **Unknown items**: yuzu, sesame oil. Event context kept out of items |
| F05 | lunch | **Dishes not on the menu**: ramen, poke bowl. Edamame as raw material, not dish |
| F06 | dinner | Voice transcript, no punctuation, English names in Hebrew, "salmon is fine" ignored, safety incident |
| F07 | lunch | Quiet shift: only a compliment, no invented stock alerts |
| F08 | dinner | Ambiguity: פילדלפיה = cheese, dish described not named, vague complaint (low confidence), "חצי ארגז" |
| F09 | dinner | English-heavy, fridge incident, gluten-free soy ≠ soy sauce, "x2" |
| F10 | lunch | Requested quantities under the 3× line, "שלוש מנות", typo "teriaki", two facts about one dish |

42 expected items in total; 5 of 10 shifts end in Needs review.

## Run

```bash
pip install jsonschema
python3 tools/check_fixtures.py                 # expected outputs are valid
python3 tools/check_fixtures.py --actual out/   # score agent outputs saved as out/F01.json ...
```

## Design choices to confirm

- The Shift Agent flags `quantity_anomaly` at intake (PRD puts it on the Ops Agent's drafts). It keeps the number and only flags it, so the Ops Agent check still applies.
- Customer requests for dishes not on the menu are `change_request` with `unmatched_dish`.
- A complaint about a dish that was not sent back is `other` (the PRD has no "complaint" type).
- Context like "busy shift" or "event of 30" goes to `shift_context_he`, not to items.
