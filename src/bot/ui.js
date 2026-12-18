import { churchDate } from "../services/eventService.js";

export const escapeHtml = input => String(input ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const PAGE_SIZE = 8;
export const DOB_RE = /^\d{4}-\d{2}-\d{2}$/;

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

export const currentMonthMM = () => {
  const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  return String(ist.getMonth() + 1).padStart(2, "0");
};

export const shiftMonth = (mm, delta) => {
  let n = parseInt(mm, 10) + delta;
  if (n < 1) n = 12;
  if (n > 12) n = 1;
  return String(n).padStart(2, "0");
};

export const deriveMMDD = (dateStr) => (dateStr ? dateStr.slice(5) : undefined);

export const stripHtml = (input) => {
  if (!input) return "";
  let clean = input;
  let previous;
  do {
    previous = clean;
    clean = clean.replace(/<[^>]*>/g, "");
  } while (clean !== previous);
  return clean;
};

/**
 * Renders a {text, keyboard} screen in place when a messageId is available
 * (i.e. we're reacting to a button tap), falling back to a fresh message
 * otherwise (first open, or when the original message can't be edited —
 * e.g. it was a photo).
 */
export const renderScreen = async (bot, chatId, messageId, screen) => {
  if (!screen) return;
  const screenText = screen.text || "";
  const opts = { 
    reply_markup: { inline_keyboard: Array.isArray(screen.keyboard) ? screen.keyboard : [] },
    parse_mode: "HTML" 
  };
  let parseFailed = false;

  if (messageId) {
    try {
      await bot.editMessageText(screenText, { chat_id: chatId, message_id: messageId, ...opts });
      return;
    } catch (err) {
      if (/message is not modified/i.test(err.message)) return;
      if (/can't parse entities/i.test(err.message)) {
        parseFailed = true;
        try {
          const plainText = stripHtml(screenText);
          await bot.editMessageText(plainText, { chat_id: chatId, message_id: messageId, reply_markup: opts.reply_markup });
          return;
        } catch (_) {}
      }
      // fall through to sending a fresh message
    }
  }

  const textToSend = parseFailed ? stripHtml(screenText) : screenText;
  const sendOpts = parseFailed ? { reply_markup: opts.reply_markup } : opts;

  try {
    await bot.sendMessage(chatId, textToSend, sendOpts);
  } catch (err) {
    if (/can't parse entities/i.test(err.message)) {
      const plainText = stripHtml(screenText);
      await bot.sendMessage(chatId, plainText, { reply_markup: opts.reply_markup }).catch((e) => console.error("renderScreen fallback failed:", e.message));
    } else {
      console.error("renderScreen sendMessage failed:", err.message);
    }
  }
};


// Date shortcuts always use the church's local day, independent of server timezone.
export function dateKeyboard(prefix, { allowSkip = false, now = new Date() } = {}) {
  const today = new Date(churchDate(now).iso + "T00:00:00Z");
  const offset = days => {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };
  const option = (label, date) => ({ text: `${label} (${date.slice(5)})`, callback_data: `${prefix}:${date}` });
  const rows = [[option("Today", offset(0)), option("Tomorrow", offset(1))],
    [option("Next Sunday", offset((7 - today.getUTCDay()) % 7 || 7))]];
  if (allowSkip) rows[1].push({ text: "No due date", callback_data: `${prefix}:skip` });
  rows.push([{ text: "Cancel", callback_data: "home:show" }]);
  return { inline_keyboard: rows };
}

export const isIsoDate = text => typeof text === "string" && /^\d{4}-\d{2}-\d{2}$/.test(text) &&
  !Number.isNaN(Date.parse(text + "T00:00:00Z")) && new Date(text + "T00:00:00Z").toISOString().slice(0, 10) === text;
