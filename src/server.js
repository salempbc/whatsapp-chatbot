import "dotenv/config";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { connectDB } from "./config/db.js";
import { initTelegram, stopTelegram, waitForQueueToDrain } from "./bot/index.js";
import { startScheduler, stopScheduler } from "./scheduler/dailyJob.js";
import { loadAuthorizedUsersCache } from "./services/userService.js";
import { ensureMemberStatusIntegrity } from "./services/memberService.js";

let server;
let shuttingDown = false;
async function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  const deadline = setTimeout(() => process.exit(1), 20_000);
  deadline.unref();
  try {
    stopScheduler();
    const closeServer = server ? new Promise(resolve => server.close(resolve)) : Promise.resolve();
    await stopTelegram();
    await Promise.all([closeServer, waitForQueueToDrain()]);
    await mongoose.disconnect();
  } catch (err) {
    console.error("Shutdown failure:", err.message);
    exitCode = 1;
  }
  clearTimeout(deadline);
  process.exit(exitCode);
}

for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => shutdown());
process.on("uncaughtException", err => { console.error("Fatal application error:", err.message); void shutdown(1); });
process.on("unhandledRejection", err => { console.error("Fatal asynchronous error:", err?.message || "Unknown failure"); void shutdown(1); });

try {
  if (!process.env.MONGO_URI || !process.env.ADMIN_ID || !process.env.BOT_TOKEN) throw new Error("MONGO_URI, ADMIN_ID and BOT_TOKEN are required");
  await connectDB();
  await loadAuthorizedUsersCache();
  await ensureMemberStatusIntegrity();
  initTelegram();
  await startScheduler();
  const port = Number(process.env.PORT || 3000);
  server = createApp({ isShuttingDown: () => shuttingDown }).listen(port, () => console.log(`SPBC CMS listening on ${port}`));
} catch (err) {
  console.error("Application startup failed:", err.message);
  await shutdown(1);
}
