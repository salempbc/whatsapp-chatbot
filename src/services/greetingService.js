import Member from "../models/Member.js";
import GreetingLog, { GREETING_STATUS } from "../models/GreetingLog.js";
import { churchDate, getTodayEvents, generateTemplateMessage } from "./eventService.js";
import { getCanonicalVerse, formatGreetingCard } from "./aiService.js";

/**
 * Prepares and generates greeting records for today's celebrants idempotently.
 * Never broadcasts to groups. Persists state in GreetingLog.
 */
export const listTodayGreetings = () => GreetingLog.find(churchDateQuery()).sort({ memberName: 1 });
const churchDateQuery = () => { const {dateKey, year} = churchDate(); return { dateKey, year }; };
const createOnce = async (payload) => {
  try { return await GreetingLog.create(payload); }
  catch (err) {
    if (err.code !== 11000) throw err;
    return GreetingLog.findOne({dateKey: payload.dateKey, year: payload.year, memberId: payload.memberId, type: payload.type});
  }
};
const assertEditable = log => {
  if (!log) throw Object.assign(new Error("Greeting not found"), {status: 404});
  if ([GREETING_STATUS.SKIPPED, GREETING_STATUS.MARKED_AS_SHARED].includes(log.status)) {
    throw Object.assign(new Error("Greeting is already finalized"), {status: 409});
  }
};
export const prepareTodayGreetings = async () => {
  const { dateKey, year } = churchDate();
  const { birthdays, weddings } = await getTodayEvents();

  const prepared = [];

  // 1. Process birthdays
  for (const m of birthdays) {
    let log = await GreetingLog.findOne({
      dateKey,
      year,
      memberId: m._id,
      type: "birthday"
    });

    if (!log) {
      const verseObj = await getCanonicalVerse("birthday", m);
      const templateMsg = await generateTemplateMessage(m, "birthday");
      const formatted = formatGreetingCard({
        eventType: "birthday",
        member: m,
        verseText: verseObj.text,
        verseRef: verseObj.reference,
        templateText: templateMsg
      });

      log = await createOnce({
        dateKey,
        year,
        type: "birthday",
        memberId: m._id,
        memberName: m.name,
        spouseName: m.spouseName || "",
        status: GREETING_STATUS.READY_FOR_REVIEW,
        text: formatted,
        originalText: formatted,
        style: "pastoral",
        verseReference: verseObj.reference,
        verseText: verseObj.text,
        photo: m.photo || null
      });
    }

    prepared.push(log);
  }

  // 2. Process weddings (deduplicated per couple)
  for (const m of weddings) {
    let log = await GreetingLog.findOne({
      dateKey,
      year,
      memberId: m._id,
      type: "wedding"
    });

    if (!log) {
      const verseObj = await getCanonicalVerse("wedding", m);
      const templateMsg = await generateTemplateMessage(m, "wedding");
      const formatted = formatGreetingCard({
        eventType: "wedding",
        member: m,
        verseText: verseObj.text,
        verseRef: verseObj.reference,
        templateText: templateMsg
      });

      log = await createOnce({
        dateKey,
        year,
        type: "wedding",
        memberId: m._id,
        memberName: m.name,
        spouseName: m.spouseName || "",
        status: GREETING_STATUS.READY_FOR_REVIEW,
        text: formatted,
        originalText: formatted,
        style: "pastoral",
        verseReference: verseObj.reference,
        verseText: verseObj.text,
        photo: m.photo || null
      });
    }

    prepared.push(log);
  }

  return prepared;
};

/**
 * Regenerate greeting with new style or newly selected verse
 */
export const regenerateGreeting = async (logId, { style, verseReference, verseText } = {}) => {
  const log = await GreetingLog.findById(logId);
  assertEditable(log);

  const member = await Member.findById(log.memberId);
  const targetStyle = style || log.style || "pastoral";
  let targetRef = verseReference || log.verseReference;
  let targetVerse = verseText || log.verseText;

  if (!targetVerse) {
    const fresh = await getCanonicalVerse(log.type, member || { name: log.memberName });
    targetRef = fresh.reference;
    targetVerse = fresh.text;
  }

  const templateMsg = member ? await generateTemplateMessage(member, log.type) : "";

  const formatted = formatGreetingCard({
    eventType: log.type,
    member: member || { name: log.memberName, spouseName: log.spouseName },
    verseText: targetVerse,
    verseRef: targetRef,
    templateText: templateMsg
  });

  log.style = targetStyle;
  log.verseReference = targetRef;
  log.verseText = targetVerse;
  log.text = formatted;
  log.status = GREETING_STATUS.READY_FOR_REVIEW;
  await log.save();

  return log;
};

/**
 * Mark a greeting as manually shared to WhatsApp
 */
export const markGreetingAsShared = async (logId) => {
  const log = await GreetingLog.findById(logId);
  if (log?.status === GREETING_STATUS.MARKED_AS_SHARED) return log;
  assertEditable(log);
  log.status = GREETING_STATUS.MARKED_AS_SHARED;
  log.sharedAt = new Date();
  await log.save();
  return log;
};

/**
 * Skip a greeting for today
 */
export const skipGreeting = async (logId) => {
  const log = await GreetingLog.findById(logId);
  if (log?.status === GREETING_STATUS.SKIPPED) return log;
  assertEditable(log);
  log.status = GREETING_STATUS.SKIPPED;
  await log.save();
  return log;
};

/**
 * Update edited text for a greeting
 */
export const updateGreetingText = async (logId, newText) => {
  const log = await GreetingLog.findById(logId);
  assertEditable(log);
  log.text = newText;
  log.status = GREETING_STATUS.EDITED;
  await log.save();
  return log;
};
