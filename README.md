Pocket Debate Bot
=================

A playful web app where two AI debaters argue a topic while you watch, nudge either side, and optionally let an AI judge score the round.

- Stack: Next.js (App Router) + Bun + Tailwind/shadcn + Gemini (`@google/genai`)
- Features: Opening statements, turn-by-turn replies, per-side nudges, impartial AI judge with scores, sexy gradient UI

Quick Start (Bun)
-----------------

Prereqs: Bun 1.2+, Node 20+

1) Install deps
   bun install

2) Configure env
   - Copy `.env.example` to `.env` and set `GEMINI_API_KEY` (Google AI Studio)
   - Optional: tune `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS`, `GEMINI_THINKING_BUDGET`

3) Run dev server
   bun run dev

Open http://localhost:3000

Environment
-----------

- `GEMINI_API_KEY` (required) — API key from Google AI Studio
- `GEMINI_MODEL` (default `gemini-2.5-flash`)
- `GEMINI_FALLBACK_MODELS` (default `gemini-2.0-flash-001`)
- `GEMINI_THINKING_BUDGET` (default `0` for speed; set >0 to enable 2.5 Flash “thinking”)

API Endpoints
-------------

- `POST /api/debate/start`
  - body: `{ topic: string, proName?: string, conName?: string, style?: string }`
  - returns: `{ proName, conName, pro, con }`

- `POST /api/debate/turn`
  - body: `{ topic: string, side: "pro"|"con", messages: {side,content}[], nudge?: string, maxWords?: number }`
  - returns: `{ content }`

- `POST /api/debate/judge`
  - body: `{ topic: string, messages: {side,content}[], criteria?: string }`
  - returns: `{ scores, winner, reasoning }` (JSON parsed from the model)

Overload Handling
-----------------

Requests use retries with exponential backoff and fallbacks. If Gemini is overloaded, endpoints return HTTP 503 `{ overloaded: true }`. The UI shows a friendly retry message.

Scripts
-------

- `bun run dev` — start Next dev server
- `bun run build` — build production app
- `bun run start` — start production server
- `bun run lint` — run ESLint

License
-------

MIT — see LICENSE.
