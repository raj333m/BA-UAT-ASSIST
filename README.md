# BA Tester Assist

A voice-first UAT checker for business analysts. Upload the High-Level Design (HLD); Aanya drafts executable test cases; upload the BAU and post-change files; get a summary, a detailed A vs B analysis (A − B, B − A and why), and exports in CSV, Excel, PDF and Word.

**Data promise:** files and results are processed in the browser and never stored. The only data kept is registrations and feedback.

## Run it on your computer (Windows, Mac or Linux)

1. Install **Node.js 20 or newer** from https://nodejs.org (LTS).
2. Open a terminal in this folder and run:
   ```
   npm install
   npm run dev
   ```
3. Open http://localhost:3000 in **Chrome or Edge** (best for voice).

Without any keys the app works fully with the five sample changes, and registrations and feedback are saved to `.data/store.json`. Copy `.env.example` to `.env.local` to turn on the AI and the cloud database.

## Settings (`.env.local` locally, Environment Variables on Vercel)

| Variable | What it does |
|---|---|
| `AI_GATEWAY_API_KEY` | Vercel AI Gateway key, for local runs. On Vercel the gateway signs in automatically. |
| `AI_MODEL_DRAFT` / `AI_MODEL_CHAT` | Optional. Defaults: `anthropic/claude-sonnet-5` (test cases) and `anthropic/claude-haiku-5.5` (Aanya's chat). |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash Redis. Added automatically when you connect an Upstash store to the Vercel project. |
| `ADMIN_KEY` | Password for `/admin`, where you can see and download registrations and feedback. |

## How it works

- `lib/engine` — the rules engine: file layout check, a safe rule language for test cases, and the streaming comparison (tested up to 5,00,000 records per file).
- `lib/client/worker.ts` — reads Excel/CSV and runs the comparison in a background thread.
- `components/Aanya.tsx` — speech in and out, intent understanding, and AI answers.
- `app/api` — registration, sign-in, feedback, admin export, and the AI routes.
- `npm run test:engine` — checks the engine against the sample pack's answer keys (set `LIB` to the unzipped pack folder).
