import { churchDate } from "../services/eventService.js";

export const validClock = (value, fallback) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value ?? "")) ? String(value) : fallback;
export const churchClock = now => new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
}).format(now);

// Catch up only jobs belonging to today's church calendar day. No stale greetings
// or day-before reminders are sent for previous days after prolonged downtime.
export function dailySchedule(now, config) {
  const date = churchDate(now).iso;
  const time = churchClock(now);
  return [
    ["morning", validClock(config.sendTime, "06:00")],
    ["reminder", validClock(config.reminderTime, "20:00")]
  ].map(([name, dueTime]) => ({ name, key: name + ":" + date, date, dueTime, due: time >= dueTime }));
}

export function describeSchedule(plan, records, now = new Date()) {
  const byKey = new Map(records.map(r => [r.key, r]));
  return plan.map(job => {
    const record = byKey.get(job.key);
    const live = record && new Date(record.expiresAt) > now;
    // Previously deployed versions held a long lease after success. Preserve
    // those claims to avoid sending another private notification after release.
    const legacy = live && !record.startedAt && !record.completedAt;
    const state = record?.completedAt ? "completed" : legacy ? "recorded" :
      record?.failedAt ? "retry_pending" : live ? "running" : job.due ? "due" : "scheduled";
    return {
      name: job.name, date: job.date, dueTime: job.dueTime, status: state,
      completedAt: record?.completedAt || null, failedAt: record?.failedAt || null
    };
  });
}
