# Shift Ops (סיכום משמרת)

A simple phone app for restaurants. The shift manager talks or types a short end-of-shift note and attaches the POS file. The app (with Gemini) turns it into a morning status and one order draft per supplier, which the owner approves and sends on WhatsApp.

Plan and requirements: [`docs/PRD.md`](docs/PRD.md).

## What's in here

| Folder | What it holds |
| --- | --- |
| `src/app/` | The app's screens: home, Close shift, Today and orders, Restaurant setup |
| `seed/` | Starting data: Girino's real menu, generic suppliers, a made-up week of POS sales |
| `ai/` | The AI instructions, the answer format and 10 Hebrew test cases |
| `docs/` | The PRD |

## Technologies

Next.js + React + TypeScript (installable phone app, PWA) · Tailwind CSS · Supabase (PostgreSQL, sign-in, file storage) · Langflow (3 AI agents, on Render) · Gemini API · Vercel · Zod · Vitest · SheetJS · GitHub · built with Claude Code.

## Run it on a computer

```
npm install
npm run dev
```

Then open http://localhost:3000. Settings go in `.env.local` (see `.env.example`). Never commit keys.

## Status

Phase 0: empty app with the three screens as placeholders.
