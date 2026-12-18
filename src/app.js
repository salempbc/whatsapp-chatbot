import "dotenv/config";
import express from "express";
import compression from "compression";
import cors from "cors";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import apiRouter from "./api/index.js";
import { captureError } from "./services/errorLogService.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp({ isShuttingDown = () => false, trustProxy = Number(process.env.TRUST_PROXY_HOPS ?? 1) } = {}) {
const app = express();

/* Standard reverse proxy setup. Trust the first hop (Render / cloud edge proxy)
   so express-rate-limit correctly resolves client IP from X-Forwarded-For. */
app.set("trust proxy", trustProxy);

// Lightweight health check for uptime pingers (cron-job.org)
app.get("/ping", (req, res) => res.status(200).send("pong"));

/* Readiness probe: 200 only while the database connection is up, so the
   platform stops routing traffic during a DB outage or shutdown. */
app.get("/readyz", (req, res) => {
  const ready = mongoose.connection.readyState === 1 && !isShuttingDown();
  res.status(ready ? 200 : 503).json({ ready });
});

/* Correlate logs and error reports with a per-request id (echoed to the client). */
app.use((req, res, next) => {
  req.id = crypto.randomUUID();
  res.setHeader("X-Request-Id", req.id);
  next();
});

/* --- 1. SECURITY & OPTIMIZATION MIDDLEWARE --- */
app.use(compression());
/* The admin UI is served from the same origin, so cross-origin access is only
   granted to the configured WEBAPP_URL; everything else is same-origin only. */
const allowedOrigin = (() => {
  try {
    return process.env.WEBAPP_URL ? new URL(process.env.WEBAPP_URL).origin : false;
  } catch (_) {
    return false;
  }
})();
app.use(cors({ origin: allowedOrigin, credentials: true }));

// Helmet for security headers with Content Security Policy and iframe compatibility for Telegram WebApp
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "https://telegram.org"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "blob:", "https:"],
      connectSrc: ["'self'", "https://telegram.org", "https://*.telegram.org", "https://api.telegram.org"],
      frameAncestors: ["'self'", "https://web.telegram.org", "https://*.telegram.org", "https://telegram.org"]
    }
  },
  xFrameOptions: false
}));

// Rate limiter for API routes to prevent DDoS / Spam
const apiLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 300, // limit each IP to 300 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  /* Telegram delivers every update from a small pool of IPs and the endpoint is
     already protected by the webhook secret, so throttling it only drops
     legitimate messages. */
  skip: (req) => req.path === "/bot-webhook",
  message: { error: "Too many requests, please try again later." }
});

// Rate limiter for SPA page fallback routes
const pageLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." }
});

/* --- 2. ROUTES --- */

/* Admin route — redirects cleanly to SPA root without credential exposure */
app.get("/admin", (req, res) => {
  return res.redirect("/");
});

/* The frontend is built by Vite into dist/ (hashed, immutable assets). */
const distDir = path.join(__dirname, "../dist");

/* The service worker and HTML shell must never be served stale; hashed assets are immutable. */
app.get("/sw.js", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  next();
});

app.use(express.static(distDir, {
  setHeaders: (res, filePath) => {
    if (filePath.includes(`${path.sep}assets${path.sep}`)) {
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    } else if (filePath.endsWith(".html")) {
      res.setHeader("Cache-Control", "no-cache");
    }
  }
}));

// Apply rate limiter specifically to /api
/* /api/v1 is the stable versioned prefix; /api remains as a backwards-compatible alias. */
app.use(["/api/v1", "/api"], apiLimiter, apiRouter);

app.get("*", pageLimiter, (req, res) => {
  const indexFile = path.join(distDir, "index.html");
  if (!fs.existsSync(indexFile)) {
    return res.status(503).json({ error: "Frontend build missing. Run `npm run build` (dist/index.html not found)." });
  }
  res.sendFile(indexFile);
});

/* Catch-all global Express error handler */
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "Malformed JSON payload" });
  }
  if (err?.name === "CastError") {
    return res.status(400).json({ error: "Invalid resource identifier format" });
  }
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ error: "Payload exceeds size limit (max 15MB)" });
  }

  console.error("💥 [EXPRESS ERROR]:", err?.stack || err?.message || err);

  // Capture error into database for CMS audit & debugging
  captureError({
    error: err,
    source: "express",
    endpoint: req.path,
    method: req.method,
    statusCode: err.status || 500,
    userId: req.user?.id || "client",
    userName: req.user?.username || "",
    context: {
      ip: req.ip,
      requestId: req.id,
      userAgent: req.headers["user-agent"]
    }
  }).catch(() => {});

  if (res.headersSent) return next(err);
  const statusCode = Number(err.status) || 500;
  const clientMessage = (statusCode >= 500)
    ? "Internal server error"
    : (err.message || "Internal server error");
  res.status(statusCode).json({ error: clientMessage });
});


return app;
}
