# Shift Ops (סיכום משמרת)

A simple phone app for restaurants. The shift manager talks or types a short end-of-shift note and attaches the POS file. The app (with Gemini) turns it into a morning status and one order draft per supplier, which the owner approves and sends on WhatsApp.

Plan and requirements: [`docs/PRD.md`](docs/PRD.md).

## What's in here

| Folder | What it holds |
| --- | --- |
| `src/app/` | The app's screens: home, Close shift, Today and orders, Restaurant setup |
| `seed/` | Starting data: Girino's real menu, generic suppliers, a made-up week of POS sales |
| `src/lib/agents/` | The Shift and Sales agents, their answer formats and the safety rules |
| `src/lib/pos/` | Reads POS files (CSV / Excel) and compares sales with past shifts |
| `ai/` | How the agents work, Langflow flows and 10 Hebrew test shifts |
| `tests/` | Automatic tests (`npm test`) |
| `docs/` | The PRD |

## Technologies

Next.js + React + TypeScript (installable phone app, PWA) · Tailwind CSS · Supabase (PostgreSQL, sign-in, file storage) · Langflow (3 AI agents, on Render) · Gemini API · Vercel · Zod · Vitest · read-excel-file + Papa Parse (POS files) · GitHub · built with Claude Code.

## Run it on a computer

```
npm install
npm run dev
```

Then open http://localhost:3000. Settings go in `.env.local` (see `.env.example`). Never commit keys.

## Status

- Phase 0: empty app with the three screens as placeholders.
- Phase 1: database with privacy rules, sign-in, restaurant setup screen.
- Phase 2: Close shift (voice or text + POS file) → Shift Agent and Sales Agent → results page with items to review. Sales history import on the setup screen.
