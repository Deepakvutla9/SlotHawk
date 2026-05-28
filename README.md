# SlotHawk 🎯

**Automatic PennDOT appointment optimizer.** SlotHawk monitors PennDOT's public booking page 24/7 and auto-rebooks your DMV appointment the instant a better slot opens — then sends you an SMS and email confirmation.

## Features

- **24/7 Monitoring** — checks PennDOT every 15 minutes across all your preferred locations
- **Auto-Rebook** — books the better slot immediately, no manual action needed
- **Smart Filtering** — only rebooks within your preferred dates, days, times, and minimum improvement threshold
- **SMS + Email Alerts** — Twilio SMS and SMTP email notifications on every rebook
- **Multi-Location** — monitor up to 5 PennDOT DMV locations simultaneously
- **No DMV Login Required** — uses PennDOT's public booking form only
- **Full Dashboard** — current appointment, monitoring status, preferences, and booking history
- **Paid-Tier Ready** — subscription tier column in DB, interval-per-tier support baked in (all free now)

## Tech Stack

| Layer | Tech |
|---|---|
| Frontend | React + Vite + Tailwind CSS |
| Backend | Node.js + Express |
| Database | Supabase (PostgreSQL + Auth + RLS) |
| SMS | Twilio |
| Email | Nodemailer (SMTP) |
| Scraping | Playwright (Chromium) |
| Scheduling | node-cron |

## Project Structure

```
SlotHawk/
├── frontend/          # React + Vite app
│   └── src/
│       ├── pages/     # Landing, Auth, Dashboard, Preferences, History
│       ├── hooks/     # useAuth
│       └── lib/       # supabase client, API helpers
├── backend/           # Node + Express API
│   └── src/
│       ├── routes/    # preferences, appointments, history, locations
│       └── services/  # scraper, monitor, booking, notifications
└── supabase/
    └── migrations/    # DB schema
```

## Setup

### 1. Database

Run `supabase/migrations/001_initial_schema.sql` in your Supabase project's SQL editor.

### 2. Backend

```bash
cd backend
cp .env.example .env
# Fill in Supabase, Twilio, and SMTP credentials
npm install
npm run dev          # API server on :3001
npm run monitor      # Start the 24/7 monitor process
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
npm run dev          # Dev server on :5173
```

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description |
|---|---|
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (bypasses RLS for backend) |
| `SUPABASE_ANON_KEY` | Anon key (used to verify user JWTs) |
| `TWILIO_ACCOUNT_SID` | Twilio account SID |
| `TWILIO_AUTH_TOKEN` | Twilio auth token |
| `TWILIO_PHONE_NUMBER` | Your Twilio phone number |
| `SMTP_HOST` | SMTP host (e.g. smtp.gmail.com) |
| `SMTP_PORT` | SMTP port (587) |
| `SMTP_USER` | SMTP username |
| `SMTP_PASS` | SMTP password / app password |
| `MONITOR_INTERVAL_MINUTES` | How often to check (default: 15) |
| `PENNDOT_BASE_URL` | PennDOT booking URL |
| `PLAYWRIGHT_HEADLESS` | Set to `false` to watch the browser (default: true) |

### Frontend (`frontend/.env`)

| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon key |

## Scraper Notes

The Playwright scraper in `backend/src/services/scraper.js` is built around PennDOT's booking form structure. PennDOT occasionally updates their page — if scraping breaks, inspect the live page and update the CSS selectors in `scrapeAvailableSlots()` and `bookSlot()`.

**Adapting the scraper:**
1. Navigate to the PennDOT booking URL manually
2. Open DevTools and inspect the service type dropdown, location selector, calendar cells, and time picker
3. Update the selectors in `scraper.js` to match

## Paid Tier Architecture

The `user_subscriptions` table already tracks tier (`FREE` | `PRO` | `ELITE`) and `monitor_interval_minutes` per user. To activate paid tiers:
1. Add a Stripe integration
2. Update `user_subscriptions.tier` and `monitor_interval_minutes` on payment
3. The monitor service reads `monitor_interval_minutes` from the join — no other changes needed

## Disclaimer

SlotHawk is not affiliated with, endorsed by, or connected to PennDOT or the Commonwealth of Pennsylvania. Always verify your appointment details directly at [dot.state.pa.us](https://www.dot.state.pa.us).
