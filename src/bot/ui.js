import { AsyncLocalStorage } from "node:async_hooks";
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

export const stripHtml = (input = "") => String(input).replace(/<[^>]*>/g, "");
export const plainText = input => stripHtml(input).replace(/&(amp|lt|gt|quot|#39);/g, (_, key) =>
  ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" })[key]);
export const compact = (input, limit = 44) => {
  const chars = Array.from(String(input ?? "").replace(/\s+/g, " ").trim());
  return chars.length > limit ? chars.slice(0, limit - 1).join("") + "…" : chars.join("");
};
export const button = (text, callback_data) => ({ text: compact(text), callback_data });
export const menu = () => button("Menu", "home:show");
export const back = (route, label = "Back") => button(label, route);
export const panel = (title, body = "", keyboard = []) => ({
  text: `<b>${escapeHtml(title)}</b>${body ? "\n\n" + body : ""}`, keyboard
});
export function pageOf(items, requested = 0, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(pages - 1, Math.max(0, Number.isSafeInteger(Number(requested)) ? Number(requested) : 0));
  return { page, pages, total: items.length, items: items.slice(page * size, page * size + size),
    label: `${items.length} total · Page ${page + 1}/${pages}` };
}
export function pager(page, pages, route) {
  const row = [];
  if (page > 0) row.push(button("‹ Previous", route(page - 1)));
  if (page + 1 < pages) row.push(button("Next ›", route(page + 1)));
  return row.length ? [row] : [];
}
export const detail = (label, value) => `<b>${escapeHtml(label)}:</b> ${escapeHtml(value ?? "—")}`;
export const statusLabel = input => String(input || "—").replace(/_/g, " ").replace(/^./, char => char.toUpperCase());

// Async-local UI context avoids sharing user permissions across concurrent chats.
const screenContext = new AsyncLocalStorage();
export const withScreenContext = (canAccess, fn) => screenContext.run(canAccess, fn);
export function normalizeKeyboard(rows = []) {
  const canAccess = screenContext.getStore();
  return rows.filter(Array.isArray).map(row => row.filter(b => {
    if (!b?.text) return false;
    if (b.callback_data !== undefined)
      return typeof b.callback_data === "string" && Buffer.byteLength(b.callback_data) > 0 &&
        Buffer.byteLength(b.callback_data) <= 64 && (!canAccess || canAccess(b.callback_data));
    return Boolean(b.url || b.web_app || b.copy_text);
  }).map(b => ({ ...b, text: compact(b.text, 48) }))).filter(row => row.length);
}
export function messageParts(text, limit = 3900) {
  const chars = Array.from(String(text || ""));
  const parts = [];
  // Bound by UTF-16 units as well as Unicode code points. Avoid splitting surrogate pairs.
  let chunk = "";
  for (const char of chars) {
    if (chunk.length + char.length > limit) { parts.push(chunk); chunk = ""; }
    chunk += char;
  }
  if (chunk) parts.push(chunk);
  return parts.length ? parts : ["No information available."];
}
export async function renderScreen(bot, chatId, messageId, screen) {
  if (!screen) return;
  const original = screen.text || "No information available.";
  const inline_keyboard = normalizeKeyboard(Array.isArray(screen.keyboard) ? screen.keyboard : []);
  const reply_markup = { inline_keyboard };
  // Long content (e.g. Scripture or an imported bulletin) is preserved, not truncated.
  // Use plain chunks when formatting would exceed Telegram's text limit.
  if (original.length > 3900) {
    const parts = messageParts(plainText(original));
    for (let i = 0; i < parts.length; i++) {
      await bot.sendMessage(chatId, parts[i], i === parts.length - 1 ? { reply_markup } : {});
    }
    return;
  }
  const opts = { reply_markup, parse_mode: "HTML" };
  if (messageId) {
    try {
      await bot.editMessageText(original, { chat_id: chatId, message_id: messageId, ...opts });
      return;
    } catch (err) {
      if (/message is not modified/i.test(err.message)) return;
      if (/can't parse entities/i.test(err.message)) {
        try {
          await bot.editMessageText(plainText(original), { chat_id: chatId, message_id: messageId, reply_markup });
          return;
        } catch (_) {
          await bot.sendMessage(chatId, plainText(original), { reply_markup });
          return;
        }
      }
    }
  }
  try {
    await bot.sendMessage(chatId, original, opts);
  } catch (err) {
    if (!/can't parse entities/i.test(err.message)) throw err;
    await bot.sendMessage(chatId, plainText(original), { reply_markup });
  }
}
export const prompt = (bot, chatId, title, body, cancelRoute = "home:show") =>
  renderScreen(bot, chatId, null, panel(title, body, [[button("Cancel", cancelRoute)]]));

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
