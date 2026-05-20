# Glossi Pipeline Dashboard

Real-time outbound pipeline metrics for Glossi. Pulls live data from Apollo.io and Attio.

## What it shows
- Circuit breaker status (bounce rate + spam rate vs. thresholds)
- 30-day email metrics: sent, delivered, replied, bounced
- Pipeline by stage (from Attio outbound_status field)
- Sequence performance: open, reply, bounce rate per sequence
- Domain warmup action alert when circuit breaker is tripped

## Signup qualification workflow
POST `/api/qualify` — Slack webhook endpoint. Receives new signup events from #glossi-signups, enriches via Apollo, checks ICP criteria (CAD/3D tech stack), creates Attio record, routes to Dahlia (enterprise 50+) or Clarence (SMB) via Slack.

## Setup

### Environment variables
Copy `.env.local.example` to `.env.local` and fill in:

| Variable | Where to get it |
|----------|----------------|
| `APOLLO_API_KEY` | Apollo → Settings → Integrations → API |
| `ATTIO_API_KEY` | Attio → Settings → Developers → API Keys |
| `SLACK_BOT_TOKEN` | api.slack.com → Your App → OAuth & Permissions |
| `SLACK_SIGNING_SECRET` | api.slack.com → Your App → Basic Information |
| `SLACK_SIGNUPS_CHANNEL_ID` | Right-click channel in Slack → Copy Channel ID |
| `SLACK_DAHLIA_USER_ID` | Slack profile → three dots → Copy Member ID |
| `SLACK_CLARENCE_USER_ID` | Same |

### Local dev
```bash
npm install
npm run dev
```

### Vercel deployment
1. Push to GitHub (`clarenceglossi/glossi-automations`)
2. Import project in Vercel → link to GitHub repo → set root directory to `glossi-dashboard`
3. Add all environment variables in Vercel project settings
4. Deploy — auto-deploys on every push to main

### Slack webhook (signup qualification)
1. api.slack.com → Your App → Event Subscriptions → Enable
2. Request URL: `https://your-vercel-url.vercel.app/api/qualify`
3. Subscribe to bot event: `message.channels`
4. Reinstall app to workspace

## ICP qualification logic
Qualified if Apollo tech stack contains: SolidWorks, Rhino, Fusion 360, Creo, CATIA, NX, KeyShot, Blender, Cinema 4D, Unreal Engine, CLO3D, or similar.

| Result | Routing |
|--------|---------|
| ICP qualified + 50+ employees | Dahlia Slack alert · Attio Tier 1 |
| ICP qualified + 5-49 employees | Clarence Slack alert · Attio Tier 2 |
| Not ICP qualified | Tagged in Attio · No alert |
