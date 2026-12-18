import Memorial from "../models/Memorial.js";
import { churchDate, getTodayKey, getTomorrowKey, getTomorrowEvents } from "../services/eventService.js";
import { sendMorningPortraits } from "../services/portraitGreetingService.js";
import { prepareTodayGreetings } from "../services/greetingService.js";
import { reviewSummaryScreen } from "../bot/handlers/review.js";
import { renderScreen, escapeHtml } from "../bot/ui.js";
import cron from "node-cron";
import { runWithLease, runScheduledOnce } from "../services/jobLeaseService.js";
import { sendAdminMessage, getBotInstance } from "../bot/index.js";
import { getSetting } from "../models/Settings.js";
import JobLease from "../models/JobLease.js";
import { dailySchedule, describeSchedule } from "./schedulePlan.js";

let morningTask = null;
let recoveryTask = null;
let reminderExactTask = null;
let startupTimer = null;
let inFlight = null;
let activeConfig = null;
let monthlyBackupTask = null;

const runMonthlyBackupJob = async () => {
  try {
    // Backups are produced by the encrypted CI workflow, never attached to Telegram messages.
    const { verifyBackupIntegrity } = await import("../services/backupService.js");
    const health = await verifyBackupIntegrity();
    await sendAdminMessage(health.healthy
      ? "Encrypted local backup authenticated. A real restore rehearsal is still required."
      : "No local encrypted backup available. Check the scheduled backup workflow.");

  } catch (err) {
    console.error("❌ Monthly backup job error:", err.message);
  }
};

/**
 * Morning job:
 * 1. Prepares greeting drafts idempotently.
 * 2. Checks memorials today.
 * 3. Delivers a private review summary directly to the Admin chat.
 * 4. NEVER automatically broadcasts to CHAT_ID or WhatsApp.
 */
const runMorningJob = async () => {
  try {
    console.log("🌞 Morning greeting job triggered (Admin Review Mode)");
    const adminId = process.env.ADMIN_ID;
    if (!adminId) {
      console.error("❌ Cannot run morning job: ADMIN_ID is unset.");
      throw new Error("ADMIN_ID is not configured");
    }

    const bot = getBotInstance();
    if (!bot) throw new Error("Telegram client unavailable");
    const todayMemorials = await Memorial.find({ date: getTodayKey() });
    const preparedLogs = await prepareTodayGreetings();
    const summary = await reviewSummaryScreen();
    if (todayMemorials.length) {
      summary.text += "\n\n<b>Memorials today</b>\n" + todayMemorials.map(m =>
        escapeHtml(m.name) + (m.relation ? " (" + escapeHtml(m.relation) + ")" : "")).join("\n");
    }
    await renderScreen(bot, adminId, null, summary);
    await sendMorningPortraits(bot,adminId,preparedLogs);

    console.log(`✅ Morning job prepared ${preparedLogs.length} greeting cards for admin review.`);
    return preparedLogs.length;
  } catch (err) {
    console.error("❌ Morning job error:", err.message);
    throw err;
  }
};

const runReminderJob = async () => {
  try {
    const { birthdays, weddings } = await getTomorrowEvents();
    const tomorrowStr = getTomorrowKey();
    const tomorrowMemorials = await Memorial.find({ date: tomorrowStr });

    if (!birthdays.length && !weddings.length && tomorrowMemorials.length === 0) return;

    let text = "📅 🔔 <b>நாளைக் குறிப்புகள் (Admin Reminder):</b>\n\n";
    if (birthdays.length) {
      text += "🎂 <b>பிறந்தநாள்:</b>\n";
      for (const m of birthdays) text += `  🔹 ${escapeHtml(m.name)}\n`;
    }
    if (weddings.length) {
      text += "\n💍 <b>திருமண நாள்:</b>\n";
      for (const m of weddings) text += `  🔹 ${escapeHtml(m.name)} & ${escapeHtml(m.spouseName || "அவர்கள்")}\n`;
    }

    if (tomorrowMemorials.length > 0) {
      text += "\n🕊️ <b>Memorials Tomorrow:</b>\n";
      tomorrowMemorials.forEach(m => {
        text += `  - ${escapeHtml(m.name)} ${m.relation ? "(" + escapeHtml(m.relation) + ")" : ""}\n`;
      });
    }

    const bot = getBotInstance();
    if (!bot || !process.env.ADMIN_ID) throw new Error("Telegram admin destination unavailable");
    await renderScreen(bot,process.env.ADMIN_ID,null,{text,keyboard:[]});
    console.log("🔔 Day-before reminder sent privately to admin");
  } catch (err) {
    console.error("❌ Reminder job error:", err.message);
    throw err;
  }
};

export const triggerNow = async () => {
  const result = await runScheduledOnce("morning:" + churchDate().iso, runMorningJob);
  if (result === null) throw Object.assign(new Error("Today’s job has already run; prepare or review greetings instead."), {status: 409});
  return result;
};

export const stopScheduler = () => {
  stopAll();
};

const stopAll = () => {
  if (morningTask) { morningTask.stop(); morningTask = null; }
  if (reminderExactTask) { reminderExactTask.stop(); reminderExactTask=null; }
  if (recoveryTask) { recoveryTask.stop(); recoveryTask = null; }
  if (startupTimer) { clearTimeout(startupTimer); startupTimer = null; }
  activeConfig = null;
  if (monthlyBackupTask) { monthlyBackupTask.stop(); monthlyBackupTask = null; }
};

const toCron = (value, fallback) => {
  const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value ?? "")) ? String(value) : fallback;
  if (time !== value) {
    console.warn(`ℹ️ Invalid schedule time ${JSON.stringify(value)}, falling back to ${fallback}`);
  }
  const [hh, mm] = time.split(":");
  return { cron: `${Number(mm)} ${Number(hh)} * * *`, time };
};

export const getSchedulerStatus = async (now = new Date()) => {
  const config = activeConfig || { sendTime: await getSetting("sendTime","06:00"), reminderTime: await getSetting("reminderTime","20:00") };
  const plan = dailySchedule(now,config);
  const records = await JobLease.find({key:{$in:plan.map(job=>job.key)}}).lean();
  return { timezone:"Asia/Kolkata", recoveryIntervalMinutes: 2, jobs:describeSchedule(plan,records,now) };
};

// Each tick is cheap when all work is accounted for. A persisted claim protects
// against concurrent starts during deployment and on-demand execution.
export const catchUpDueJobs = async (now = new Date()) => {
  if (!activeConfig || inFlight) return;
  const plan = dailySchedule(now,activeConfig).filter(job=>job.due);
  if (!plan.length) return;
  inFlight = (async () => {
    const records = await JobLease.find({ key: { $in: plan.map(job=>job.key) }, expiresAt:{$gt:now} }).lean();
    const held = new Set(records.map(record=>record.key));
    for (const job of plan) {
      if (!activeConfig || churchDate().iso!==job.date || held.has(job.key)) continue;
      try { await runScheduledOnce(job.key,job.name==="morning"?runMorningJob:runReminderJob); }
      catch (err) { console.error("Scheduled job failed:",job.name,err.message); }
    }
  })();
  try { await inFlight; } finally { inFlight=null; }
};

export const startScheduler = async () => {
  stopAll();
  const morning = toCron(await getSetting("sendTime", "06:00"), "06:00");
  const reminder = toCron(await getSetting("reminderTime", "20:00"), "20:00");
  activeConfig={sendTime:morning.time,reminderTime:reminder.time};
  const recover=()=>catchUpDueJobs().catch(err=>console.error("Scheduler recovery check failed:",err.message));
  morningTask=cron.schedule(morning.cron,recover,{timezone:"Asia/Kolkata"});
  recoveryTask=cron.schedule("*/2 * * * *",recover,{timezone:"Asia/Kolkata"});
  // Keep exact minute dispatch as well as the recovery tick.
  reminderExactTask=cron.schedule(reminder.cron,recover,{timezone:"Asia/Kolkata"});
  monthlyBackupTask=cron.schedule("15 6 1 * *",()=>runWithLease("monthly-backup:"+churchDate().iso,24*60*60_000,runMonthlyBackupJob).catch(err=>console.error("Monthly backup check failed:",err.message)),{timezone:"Asia/Kolkata"});
  // Startup catch-up after HTTP readiness. Never make /ping perform jobs.
  startupTimer=setTimeout(recover,5000);startupTimer.unref?.();
  console.log(`Scheduler started (${morning.time} IST daily + ${reminder.time} IST reminder; 2-minute recovery)`);
};

export const restartScheduler = async () => {
  await startScheduler();
};
