# THE LAST DROP

> *"Some things are not meant to be carried forever."*

A minimal, cinematic web experience for letting go. Visitors write something they want to leave behind, press **DROP IT**, and watch their words appear inside the actual burning-and-submerging video (`public/drop-ritual.mp4`) before dissolving into dark water and ending with **IT ENDS HERE.**

The entire emotional experience is **100% free** and works **without a backend or login**. Optional support via **Telegram Stars (`XTR`)** uses a custom-amount input (no fixed packages) backed by a secure, zero-dependency Node.js server.

---

## Project Structure

- `public/drop-ritual.mp4` — The actual uploaded `29585.mp4` (losslessly faststart-remuxed for instant mobile playback: 720×1280, H.264/AAC, 10.03s).
- `public/drop-poster.jpg` — Extracted high-res frame used for instant first paint and arrival atmosphere.
- `src/App.tsx` — Four-screen emotional flow (`arrival` → `write` → `release` → `end`).
- `src/components/DropStage.tsx` — Plays `/drop-ritual.mp4` with frame-synchronized text dissolution (0–1.8s burning → 1.8–2.8s plunge → 2.8–5.6s dissolve underwater → fade to black).
- `src/components/ShareModal.tsx` — Privacy-first 9:16 (1080×1920) share card for Instagram Stories, WhatsApp, and Telegram. User text is **off by default** and never put in any URL.
- `src/components/SupportModal.tsx` — Custom-amount Telegram Stars (`XTR`) contribution interface (zero fixed packages), two-step confirmation, backend webhook verification polling.
- `src/config/campaign.ts` — Central copy, video timing, and Stars limit config.
- `server/index.mjs` — Zero-dependency Node 18+ server handling `/api/stars/create-invoice`, `/api/stars/status`, `/api/telegram/webhook`, and byte-range static MP4 serving.
- `server/telegramStars.mjs` — Core validation, `createInvoiceLink` (`currency: "XTR"`, `provider_token: ""`), timing-safe webhook verification, `pre_checkout_query`, and idempotent `successful_payment` deduplication.
- `server/test-stars.mjs` — Automated tests for validation, webhook verification, and duplicate update idempotency.
- `TELEGRAM_PAYOUT_GUIDE.md` — Official Telegram Stars balance check, 21-day hold, Fragment payout rules, and INR conversion honesty.
- `.env.example` — Environment template (no real secrets).

---

## Run Locally

### Prerequisites
- Node.js 18 or newer

### 1. Install dependencies
```bash
npm install
```

### 2. Run the automated Telegram Stars backend tests
```bash
npm run test:stars
```

### 3. Build for production
```bash
npm run build
```

### 4. Start the full app (Frontend + Backend on one port)
```bash
npm run server
```
Open `http://localhost:8787` in your browser.

*(Or run frontend dev server with hot reload in one terminal via `npm run dev` and the backend in another via `npm run server`.)*

---

## Connect Your Telegram Bot for Live Stars Payments

1. Message **@BotFather** in Telegram and create a bot (or choose an existing bot) to get your **Bot Token**.
2. Generate a random webhook secret string (e.g. `openssl rand -hex 32`).
3. Set environment variables on your backend host (never commit them or expose them in frontend JS):
   - `TELEGRAM_BOT_TOKEN=<your_bot_token>`
   - `TELEGRAM_WEBHOOK_SECRET=<your_random_secret>`
   - `ALLOWED_ORIGIN=https://<your-frontend-domain>`
   - `PORT=8787`
4. Register your HTTPS webhook with Telegram:
   ```bash
   TELEGRAM_BOT_TOKEN=<token> \
   TELEGRAM_WEBHOOK_SECRET=<secret> \
   WEBHOOK_URL=https://<your-backend-domain>/api/telegram/webhook \
   npm run set-webhook
   ```
5. Verify health endpoint: `GET https://<your-backend-domain>/api/health` returns `{"ok":true,"telegramConfigured":true,"webhookSecretConfigured":true}`.

---

## Free Hosting / Deployment Options

### Option A — Static Frontend Only (Core experience works free forever)
- **Cloudflare Pages** or **Netlify** (Free tier):
  - Build command: `npm run build`
  - Output directory: `dist`
  - The full emotional ritual, actual video, and 9:16 share card work with zero backend cost.

### Option B — Full App (Frontend + Telegram Stars Backend)
- **Render** (Free Web Service) / **Railway** / **Fly.io**:
  - Build command: `npm run build`
  - Start command: `node server/index.mjs`
  - Add `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` in the host's Environment Variables panel.
  - Note: Free-tier sleeping containers may take ~30–50 seconds to wake after idle time; Telegram expects `pre_checkout_query` answers within **10 seconds**. For consistently instant production payment webhooks, use an always-on tier or move the backend handler to a serverless platform like **Cloudflare Workers**.
  - Note: `server/telegramStars.mjs` stores pending/confirmed orders in memory for simplicity and zero DB cost. If you run multiple backend replicas or expect restarts during active checkouts, connect a free persistent store (e.g., Cloudflare KV, Upstash Redis, or SQLite).

---

## Privacy Architecture

- **Private writing never leaves the visitor's device.** It lives strictly in React memory during the active session.
- It is **never** saved to `localStorage`, `sessionStorage`, cookies, analytics, a database, a URL, Telegram, or payment metadata.
- The active input is cleared immediately when **DROP IT** is pressed.
- The optional 9:16 share image excludes private words by default.

---

## What Still Requires Your Manual Setup

1. Adding your own `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` to your backend environment (never shared or hardcoded here).
2. Deploying to an HTTPS domain and running `npm run set-webhook`.
3. Enabling two-step verification on your Telegram account and linking a wallet on **Fragment** before withdrawing eligible Stars (see `TELEGRAM_PAYOUT_GUIDE.md`).
