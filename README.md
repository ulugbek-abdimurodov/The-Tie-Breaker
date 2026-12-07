# The Tie Breaker

**The Tie Breaker** is an AI-powered decision studio that helps you break deadlocks with structured, interactive analysis. Enter any decision—along with optional choices and personal constraints—and the app generates a **Pros & Cons Ledger**, a **Weighted Comparison Table**, a **SWOT Analysis**, and a **Tie-Breaker Verdict** in a single workspace so you can weigh tradeoffs based on what actually matters to you.

---

## Screenshots

### 1. Decision Composer & Quick-Start Scenarios
Frame your dilemma, optionally list up to four choices (or let AI infer them automatically), add personal context or deal-breakers, and choose your starting view.

![The Tie Breaker — Decision Composer](docs/screenshots/01-decision-composer.svg)

### 2. Interactive Pros & Cons Ledger
Adjust the importance weight (`1`–`5`) of any factor, ignore points that don't matter to you, or add your own pros and cons while the **Weighted Balance Ledger** recalculates the leader in real time.

![The Tie Breaker — Interactive Pros & Cons](docs/screenshots/02-pros-cons.svg)

### 3. Weighted Comparison Matrix
Compare every option side by side across decisive criteria. Tune priority multipliers (`1x`, `2x`, `3x`), adjust `1–10` scores inline, or type a custom criterion for AI to score on demand.

![The Tie Breaker — Weighted Comparison Table](docs/screenshots/03-comparison-table.svg)

### 4. SWOT Analysis & Tie-Breaker Verdict
Inspect internal Strengths & Weaknesses alongside external Opportunities & Threats for every option, then review the **Tie-Breaker Verdict** (Deciding Factor, Gut-Check Question, Low-Regret Next Step) or run a **"What If"** re-evaluation.

![The Tie Breaker — SWOT Analysis and Tie-Breaker Verdict](docs/screenshots/04-swot-verdict.svg)

---

## Key Features

- **Three Frameworks Generated Together**: Switch instantly between **Pros & Cons**, **Comparison Table**, and **SWOT Analysis** without re-prompting.
- **Interactive Weighting & Live Scoring**:
  - Weight individual Pros and Cons from `1` (Minor) to `5` (Deal-breaker), ignore irrelevant points, or add personal items.
  - Adjust Comparison Table criterion priorities (`1x`–`3x`) and inline `1–10` scores with live weighted totals.
  - Add custom criteria to the table and have Gemini score every option on the spot (`POST /api/evaluate-criterion`).
- **Tie-Breaker Verdict & "What If" Refinement**: Compare AI's recommended edge with your own weighted scores and test new constraints (e.g., *"What if I negotiate 2 remote days?"*) to re-evaluate every framework.
- **Local History & Markdown Export**: Saved decisions persist locally in your browser with search filtering, and any brief can be copied as clean Markdown with one click.

---

## Architecture & AI Models

All Gemini API calls run exclusively on the **Express server (`server.ts`)** using the `@google/genai` SDK so your API key is never exposed to the browser.

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite, Lucide icons.
- **Backend**: Express (`server.ts`) with Vite middleware in development and static `dist/` serving in production.
- **Models**:
  - **Primary**: `gemini-3.1-flash-lite` (fast, cost-efficient structured JSON output via `responseSchema`).
  - **Automatic Fallback**: `gemini-4-hydrogen` (`ThinkingLevel.LOW`) if Flash Lite returns a transient `503` or `429`.

---

## API Key Setup

The server reads your key from the `GEMINI_API_KEY` environment variable (`process.env.GEMINI_API_KEY`).

### In Google AI Studio (Recommended)
1. Open **Settings > Secrets** in the AI Studio interface.
2. Add or update the secret named **`GEMINI_API_KEY`** with your Gemini API key.
3. Save—AI Studio injects `GEMINI_API_KEY` automatically into the server runtime with no code changes required.

### Running Locally
1. Create a key in [Google AI Studio](https://aistudio.google.com/apikey).
2. Copy `.env.example` to `.env` (which is git-ignored):
   ```bash
   cp .env.example .env
   ```
3. Set your key inside `.env`:
   ```env
   GEMINI_API_KEY="your-actual-gemini-api-key"
   ```

> **Security Note:** Never commit your real API key into `.env.example`, source files, or version control. If a key is ever pasted publicly or shared in chat, revoke and rotate it immediately in Google AI Studio.

---

## Rate Limits, Quotas & Troubleshooting

Because **The Tie Breaker** requests rich structured JSON (Pros & Cons, Comparison Table, SWOT Analysis, and Verdict) in a single pass, you may occasionally encounter Gemini API rate limits or transient capacity spikes—especially on the **free tier**.

### Common HTTP Status Codes

| Status | Meaning | Why It Happens & What to Do |
| :--- | :--- | :--- |
| **`429 Too Many Requests`** (`RESOURCE_EXHAUSTED`) | Rate limit or daily quota reached | Free-tier API keys have strict **RPM** (requests per minute), **TPM** (tokens per minute), and **RPD** (requests per day) caps. Wait ~30–60 seconds and click **Try Again**, or attach a billing-enabled (Pay-as-you-go) key in **Settings > Secrets** for much higher quotas. |
| **`503 Service Unavailable`** (`UNAVAILABLE`) | Temporary upstream high demand | Google's model servers are experiencing a brief traffic spike. These spikes are temporary—wait a few seconds and click **Try Again**, or use a billing-enabled API key for higher capacity. |
| **`403 Forbidden`** (`PERMISSION_DENIED` / `API_KEY_INVALID`) | Invalid or missing API key | Verify that `GEMINI_API_KEY` is set correctly in **Settings > Secrets** (or `.env` locally) and has not been revoked. |

### Built-In Resilience
To keep transient errors from interrupting your session, `server.ts` includes:
1. **Jittered Exponential Backoff**: Automatically retries transient `429` and `5xx` responses before failing.
2. **Model Fallback**: If `gemini-3.1-flash-lite` hits a `429` or `503`, the server automatically falls back to `gemini-4-hydrogen`.
3. **Strict JSON API Boundaries**: `/api/*` endpoints always return structured JSON errors (never HTML fallback pages) and unwrap nested SDK messages into clear explanations with a one-click **Try Again** button in the UI.

---

## Getting Started (Local Development)

### Prerequisites
- Node.js 20+ (Node 22 recommended)
- A valid `GEMINI_API_KEY`

### Install & Run
```bash
# 1. Install dependencies
npm install

# 2. Configure your environment variable
cp .env.example .env
# Edit .env and set GEMINI_API_KEY

# 3. Start the full-stack dev server (Express + Vite on http://localhost:3000)
npm run dev
```

### Build & Production Start
```bash
# Type-check
npm run lint

# Build client assets into dist/
npm run build

# Run production server
NODE_ENV=production npm start
```

---

## API Reference

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/analyze` | `POST` | Generates a full decision analysis (`options`, `prosCons`, `comparisonCriteria`, `swot`, `tieBreaker`) from `{ question, options?, context?, refinements? }`. |
| `/api/evaluate-criterion` | `POST` | Scores all existing decision options (`1–10` + summary) against a newly added custom criterion. |
| `/api/health` | `GET` | Lightweight health check returning `{ "ok": true }`. |
