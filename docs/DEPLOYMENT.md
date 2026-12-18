# Deployment & Operational Guide

## 1. Hosting Environment (Render / Docker)

The application is architected as a single-runtime Node.js service requiring minimal memory footprint (< 150 MB RSS) and zero external queue dependencies.

### Recommended Render Specification
- **Service Type:** Web Service
- **Runtime:** Node 20+
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Health Check Path:** `/ping`

---

## 2. Environment Variables Reference

| Variable | Required | Description | Example |
|---|---|---|---|
| `PORT` | Optional | HTTP port for Express (Render injects automatically) | `3000` |
| `MONGO_URI` | **Required** | MongoDB Atlas connection string | `<MONGO_URI>` |
| `BOT_TOKEN` | **Required** | Telegram bot token from @BotFather | `<BOT_TOKEN>` |
| `ADMIN_ID` | **Required** | Telegram user ID of authorized administrator | `<ADMIN_ID>` |
| `ADMIN_SECRET` | Recommended | Secure standalone secret for browser dashboard | `<ADMIN_SECRET>` |
| `WEBAPP_URL` | Optional | Public HTTPS domain for Webhook and WebApp | `<WEBAPP_URL>` |
| `GEMINI_API_KEY`| Optional | Google Gemini API key for AI prayers | `AIzaSy...` |
| `GEMINI_MODEL` | Optional | Gemini model name (default: `gemini-1.5-flash`) | `gemini-1.5-flash` |

---

## 3. Uptime & Free-Tier Wakeup (cron-job.org)

Render free web services can spin down, restart, exhaust their monthly free instance hours or experience upstream edge challenges. Free hosting has no production uptime guarantee. See [Render Free Instances](https://render.com/docs/free). An external monitor is not an uptime contract.

- Monitor the public `/ping` endpoint; it is intentionally lightweight and performs no database writes.
- Use `/readyz` to diagnose application readiness. A Cloudflare challenge or hosting-edge 403 may occur before any request reaches the process. Do not disable application authentication or attempt to circumvent edge protections.
- Morning greeting review and day-before reminders run at the configured local time (Asia/Kolkata), and the process checks for missed jobs on startup and at two-minute intervals while running. Claims and completion are recorded in MongoDB. Failed jobs are eligible to retry after five minutes; interrupted claims expire after twenty minutes. Previous calendar days are not replayed automatically.
- The dashboard and Settings display the current day's scheduler state. The scheduler only sends private admin notifications; greeting sharing remains manual. A crash after Telegram accepts a message but before MongoDB records completion can still produce a duplicate notification.
- For dependable continuous operation without a new hosting subscription, migrate to an existing always-on server with reliable power, networking, HTTPS, monitoring and backups. Only one production bot instance should consume Telegram updates at a time. Do not run a second conflicting worker or change production hosting until the migration is planned and authorized.

---

## 4. Graceful Shutdown & Data Integrity

`src/app.js` listens for `SIGTERM` and `SIGINT` signals. Upon receiving a termination signal:
1. Stops accepting new HTTP connections.
2. Drains pending Telegram messages in queue.
3. Closes long-polling connections or keeps webhooks intact for rolling deploys.
4. Safely closes MongoDB connections without dropping in-flight writes.
