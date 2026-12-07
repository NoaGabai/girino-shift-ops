# Girino Shift Ops — PRD (v2, phone app)

Dec 7, 2026 · @Noa · Replaces the monday.com version (kept in `archive/`).

## Overview

Girino Shift Ops is a simple phone app, in Hebrew, that turns the shift manager's end-of-shift note (voice or text) and the POS sales report into a morning restaurant status and supplier order drafts that the owner approves. It is a 2-day pilot built with the real team at Girino Kyōdai Sushi & Bar in Binyamina, and it is built to be **generic**: nothing about Girino is written into the code, so any restaurant can use it by uploading its own lists.

**Problem.** What happened in each shift (what ran out, which dishes came back, what customers asked to change) is not collected in one place. Ordering from suppliers depends on memory, and there is no shared view of which dishes work and which should be reconsidered.

**Why AI.** The input is messy (voice or free text, mixed topics, typos, Hebrew mixed with English and Japanese dish names) and has to be matched to the menu and supplier lists, checked for mistakes and turned into action. Forms and fixed rules cannot read "salmon almost done, table 8 sent back the spicy roll" and route each part to the right place.

**One loop:** shift note → restaurant status → order drafts → owner approval.

**Design rules (from Noa)**
1. As easy and simple as possible.
2. Feels like an app for non-technical people: an icon on the phone, no spreadsheets, no app store.
3. Generic: works for any restaurant from its own menu, suppliers and POS file.

## Users and goals

| User | Job to be done | What they touch |
| --- | --- | --- |
| Shift manager | Close the shift in about a minute: say what ran out and anything unusual | **Close shift** screen: mic button or text box, attach the POS file |
| Owner | Know the state of the restaurant each morning and order the right quantities | **Today and orders** screen: status, one order draft per supplier (approve / edit / reject) |
| Owner (once per restaurant) | Set the restaurant up | **Restaurant setup** screen: upload menu and supplier lists from a template, pick the POS file columns, add staff |

**Goals**

- Every shift in the pilot is closed through the app, not in chat or memory.
- The owner gets a daily status: top sellers, stock alerts, notable customer feedback per dish.
- Supplier orders arrive as drafts split by supplier, ready to approve and send.

**Non-goals for the pilot**

- Exact inventory counts (stock comes from the manager's alerts, not a physical count).
- Direct POS integration (a daily export file is used instead).
- Sending anything to a supplier without the owner pressing send.
- Shift scheduling and onboarding new staff (roadmap).
- App store apps (the app is a web app that installs as a phone icon).

## Success metrics

| Metric | How it is measured | Pilot target |
| --- | --- | --- |
| Adoption | Shifts closed through the app / total shifts in the pilot | All shifts |
| Manager effort | Time to close a shift | About 1 minute |
| Parsing accuracy | Items assigned to the right type and menu/catalog item, checked by hand | Measured and reported, every error listed |
| Order draft acceptance | Drafts approved as-is vs edited vs rejected | Measured and reported |
| Safety rule catches | Mistakes flagged and confirmed as real | At least one real or seeded case shown |
| Qualitative | Owner and manager feedback after the pilot | Quotes in the video + what changes next |

## Scope: four core features

### F1. Close shift (voice or free text)

- [ ] The manager taps the mic and talks, or types, in Hebrew (English and Japanese words allowed).
- [ ] The AI transcribes the voice note and splits the note into items, each with: type (stock alert / returned dish / customer change request / compliment / incident / other), menu dish or catalog item, quantity if given, original quote.
- [ ] Items it cannot match are marked **Needs review**, never guessed.
- [ ] The original text (and the voice file) is kept on the shift record.
- [ ] After sending, the manager sees a short "here's what I understood" list.

### F2. POS file upload

- [ ] The manager attaches the POS export (Excel or CSV) on the same screen.
- [ ] Each row becomes a sales line: date, shift, dish, quantity, amount.
- [ ] Which column is which is set once per restaurant on the Setup screen.
- [ ] Dish names are matched to the menu; unmatched names are flagged.
- [ ] Last week's exports are loaded on day 1 as a baseline.

### F3. Morning status

- [ ] Every morning, and after each shift, the app writes a status in Hebrew: top 5 dishes by quantity, open stock alerts, dishes with repeated change requests or returns, anything unusual.
- [ ] Dishes with low sales and no positive feedback are listed as **Dishes to review**, not as dishes to remove.
- [ ] Every claim links back to its source (the shift quote or sales line).

### F4. Supplier order drafts

- [ ] Open stock alerts become order lines, matched to the supplier catalog.
- [ ] Lines are grouped into one draft per supplier, respecting minimum order and delivery days.
- [ ] The owner can approve, edit or reject each draft.
- [ ] **Approve** opens WhatsApp (click-to-chat link) or email with the order already written; the owner presses send. Nothing is sent automatically.
- [ ] Every approved order and every owner edit is logged, so the gap between draft and final order can be measured.

## Architecture

Diagram and plain-language explanation: [Shift Ops — recommended architecture](https://claude.ai/artifact/7gEQxzFUVpqoZLTX7C8V57).

| Layer | What it does | Technology |
| --- | --- | --- |
| The app | Three screens, Hebrew right-to-left, installs as a phone icon | Next.js + React + TypeScript, PWA, Tailwind CSS |
| AI agents | Three agents, each a visual flow: **Shift Agent** (voice/text note → items), **Sales Agent** (POS rows → menu dishes, flags unknown ones), **Ops Agent** (morning status + order drafts). Each returns a fixed JSON format. The app calls them through Langflow's API | **Langflow** (on Render), model **Gemini API** (Gemini Flash), both chosen by Noa on Dec 7 |
| Safety rules | Plain code checks, never AI | TypeScript, Zod (checks AI answers), Vitest (tests) |
| Files | Reads the POS export | SheetJS |
| Data | One private space per restaurant: menu, suppliers, shifts, items, sales, orders, original notes and voice files; sign-in | Supabase (PostgreSQL, Auth, Storage, row-level security) |
| Hosting and timer | Puts the app online; runs the morning status | Vercel, Vercel Cron |
| Code | Stored in Noa's account | GitHub; built with Claude Code |

**Agents in Langflow.** Noa wants the agents visible for the demo and CV, so they are built in Langflow, a visual agent builder. Langflow runs on its own small always-on server (Render, about $7 to $25 a month; free servers sleep and are too small). Each flow is exported as JSON into the GitHub repository so it is versioned. The safety rules stay in the app's code, not in Langflow, so they never depend on the AI. If Langflow is down, the app shows the shift as Received and retries; the manager's note is never lost.

**AI provider.** Gemini handles voice and text in one call, so there is no separate speech-to-text service. The model name lives in one setting. Use the **paid tier** of the Gemini API, because on the free tier Google may use the data to improve its products. Gemini Flash prices are listed to double on Jan 1, 2027; still a few cents per shift.

## Data model

| Table | One row = | Key fields | Written by |
| --- | --- | --- | --- |
| restaurants | A restaurant | Name, language, POS column mapping | Setup |
| staff | A person | Restaurant, name, role (manager / owner), sign-in | Setup |
| menu | A dish | Name (he), category, price, pieces, POS name, aliases | Setup (upload) |
| suppliers | A supplier | Name, minimum order, delivery days, cutoff, email, phone | Setup (upload) |
| catalog | A raw material | Name, aliases, unit, usual order quantity, supplier | Setup (upload) |
| shifts | A closed shift | Date, lunch/dinner, manager, original text, voice file, POS file, status (Received / Parsed / Needs review) | Close shift + AI |
| shift_items | One fact from a note | Shift, type, dish or catalog item, quantity, original quote, confidence, needs review | AI |
| sales | One POS row | Date, shift, dish, quantity, amount | POS reader |
| status_reports | A morning status | Date, text, links to sources | AI |
| orders | One supplier draft | Supplier, lines, delivery date, message text, flags, status (Draft / Needs owner check / Approved / Sent / Rejected), owner edits | AI + owner |

Every table has a restaurant id; row-level security makes sure each restaurant sees only its own rows.

## Safety rules

The AI prepares; people decide.

| Rule | Trigger | What happens |
| --- | --- | --- |
| Quantity anomaly | More than 3× the item's usual order quantity (e.g. "200 kg salmon" vs usual 20) | Draft = Needs owner check, flag explains the gap |
| Unknown item | Not in the supplier catalog or its aliases | Needs review, left out of every draft |
| Unmatched dish | Dish in a note or POS row not on the menu | Flagged, not counted in the status until resolved |
| Low confidence | The AI is unsure of type or match | Needs review, original quote shown |
| Missed cutoff | Delivery day or cutoff already passed | Flag with the next possible delivery date |
| Below minimum | Order total below the supplier minimum | Flag, suggest adding items or waiting |
| Thin data | Fewer than 7 days of sales for a dish | Status says "not enough data" instead of a recommendation |

**Error log.** Every wrong parse or rejected draft found during the pilot is logged with its cause. At least one is shown in the demo.

## Language

Staff write and speak in Hebrew, with dish names in English or Japanese. Prompts, parsing and tests handle mixed Hebrew/English text and voice. Everything the app shows is in Hebrew.

## Seed data (in `data/`)

- **Menu: real.** Girino's 109 dishes in 15 categories, from Noa's menu file.
- **Suppliers and catalog: generic** (6 suppliers, 42 items), until the real list is available.
- **POS export: generic sample** (one made-up week, Hebrew columns: date, shift, item, quantity, amount), until the real POS system and export are known.
- The 10 Hebrew test cases in `shift-agent/fixtures/` still use placeholder ids and must be re-pointed to the real menu and the generic catalog.

## What Claude Code produces

1. The app (three screens) and its database, with an idempotent setup and spreadsheet templates for menu and suppliers.
2. Seed loading for the files in `data/`.
3. One prompt per AI step (shift note, status, orders) with its JSON schema and the safety rules.
4. A POS reader with the column mapping set on the Setup screen.
5. Voice notes sent to Gemini for transcription.
6. Automated tests: the 10 Hebrew shift notes (typos, a 10× quantity, an unknown item, a dish not on the menu) with expected output.
7. A README in plain language: accounts, settings (Supabase keys, Gemini API key), how to add a restaurant, how to reset the demo.

**Constraints.** No secrets in the code. Nothing sent without the owner. Original text kept on every record.

## Open questions

- [x] Platform: phone web app instead of monday.com (Noa, Dec 7).
- [x] AI: Gemini for everything (Noa, Dec 7).
- [x] Agents built and run in Langflow, to show agent use (Noa, Dec 7).
- [x] Menu: real menu received (Dec 7).
- [ ] Which POS system Girino uses, and what its export looks like (generic sample until then).
- [ ] Real supplier list: names, items, minimums, delivery days, contacts (generic until then).
- [ ] Who approves orders: the owner only, or also a senior manager?
- [ ] Sign-in method for staff (email link to start; phone code later if needed).

## Game plan

| Phase | When | Claude Code builds | Noa does | Check |
| --- | --- | --- | --- | --- |
| 0. Get ready | Before day 1 | This PRD; seed data; the app skeleton (done); GitHub project; app online | Approve the PRD; open accounts: GitHub repository, Supabase, Vercel, Render, Google AI Studio (Gemini, paid tier) | The empty app opens on Noa's phone |
| 1. Foundation | Day 1, morning | Database, sign-in, Setup screen, data loaded; Langflow on Render | Check the menu and lists in the app | Noa signs in and sees Girino's menu |
| 2. Manager flow | Day 1, afternoon | Close shift; Shift Agent and Sales Agent in Langflow; POS reading; safety rules; 10 test cases | Record a test voice note | The note shows up as separate items; the agent run is visible in Langflow |
| 3. First real shift | Day 1, evening | Fixes | The manager closes a real shift | Items look right |
| 4. Owner flow | Day 2, morning | Ops Agent in Langflow; morning status, order drafts, Approve → WhatsApp | Show the owner | The owner approves one real order |
| 5. Measure and demo | Day 2, afternoon/evening | Metrics table, error log | Feedback; record the video | Video under 3 minutes |

**If time runs out, cut in this order:** the Setup screen (load the lists directly, add the screen after the pilot) → voice (text is enough for the demo). The loop note → status → order draft → approval is never cut.

**Staying in the loop.** Before each phase Noa gets one or two lines on what will be built and with which technology; after each phase, what now works and what to try.

## Demo video (2–3 minutes)

1. The problem, in the owner's or manager's words (15s).
2. Why this problem out of the four the restaurant raised (15s).
3. The manager closes a shift by voice (20s).
4. The note split into items (20s).
5. POS upload and the morning status (25s).
6. Order drafts per supplier; the owner approves one and WhatsApp opens (25s).
7. A safety rule catching a real or seeded mistake, e.g. 200 kg instead of 20 (20s).
8. Pilot numbers and what the team said (20s).
9. What I would change, and the roadmap (15s).

## Roadmap after the pilot

- Real POS export, then direct POS integration.
- Real inventory counts.
- Order quantities suggested from sales trends and reservations.
- A second restaurant, to prove the app is generic.
- Shift scheduling; new staff onboarding.
