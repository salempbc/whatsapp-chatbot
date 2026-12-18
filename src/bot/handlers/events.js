import { getUnifiedEventsForRange, createChurchEvent } from "../../services/churchCalendarService.js";
import { renderScreen, escapeHtml, dateKeyboard, isIsoDate } from "../ui.js";
import { setState, getState, clearState } from "../session.js";


export const calendarListScreen = async () => {
  const todayStr = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    .toISOString()
    .slice(0, 10);
  const next30Str = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const events = await getUnifiedEventsForRange(todayStr, next30Str);

  let text = `<b>⛪ Church Events & Services</b>\n`;
  text += `<i>Scheduled programs for the next 30 days</i>\n\n`;

  if (!events.length) {
    text += `<blockquote><i>No custom events currently scheduled.</i></blockquote>`;
  } else {
    for (const e of events) {
      const timeStr = e.startTime ? ` at ${e.startTime}` : "";
      text += `📅 <b>${e.startDate}${timeStr}</b>\n`;
      text += `<b>${escapeHtml(e.title)}</b> (${e.category})\n`;
      text += `📍 ${escapeHtml(e.venue || "Church")}\n\n`;
    }
  }

  const keyboard = [
    [{ text: "➕ Add Church Event", callback_data: "events:add:start" }],
    [{ text: "📅 Monthly Roster", callback_data: "calendar:show:current" }],
    [{ text: "🏠 Return to Dashboard", callback_data: "home:show" }]
  ];

  return { text, keyboard };
};

export const eventsCallbacks = {
  "events:list": async ({ bot, chatId, messageId }) => {
    const screen = await calendarListScreen();
    await renderScreen(bot, chatId, messageId, screen);
  },
  "events:add:start": async ({ bot, chatId }) => {
    setState(chatId, { type: "events.addTitle", draft: {} });
    await bot.sendMessage(chatId, "<b>➕ Add New Church Event</b>\n\nEnter event title (e.g. 'Youth Revival Meeting'):", { parse_mode: "HTML" });
    return "Enter event title";
  },
  "events:date": async ({ bot, chatId, args }) => {
    const state = getState(chatId);
    if (!state || state.type !== "events.addDate") return "This form expired. Type /events add.";
    return eventsStateHandlers["events.addDate"]({ bot, chatId, text: args[0], state });
  }
};

export const eventsStateHandlers = {
  "events.addTitle": async ({ bot, chatId, text, state }) => {
    state.draft.title = text;
    state.type = "events.addDate";
    setState(chatId, state);

    const replyMarkup = dateKeyboard("events:date");
    await bot.sendMessage(chatId, `Event: <b>${escapeHtml(text)}</b>\n\nChoose a date below or enter <code>YYYY-MM-DD</code>:`, { parse_mode: "HTML", reply_markup: replyMarkup });
  },
  "events.addDate": async ({ bot, chatId, text, state }) => {
    if (!isIsoDate(text)) {
      return bot.sendMessage(chatId, "❌ Invalid format. Please enter date as YYYY-MM-DD (e.g., 2026-10-15):");
    }
    state.draft.startDate = text;
    state.type = "events.addTime";
    setState(chatId, state);
    await bot.sendMessage(chatId, "Enter event time as <code>HH:MM</code> (24-hour e.g. 18:30) or send /skip for default 09:30:", { parse_mode: "HTML" });
  },
  "events.addTime": async ({ bot, chatId, text, state }) => {
    if (text !== "/skip" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(text)) {
      return bot.sendMessage(chatId, "❌ Invalid format. Enter HH:MM e.g. 18:30 or /skip:");
    }
    state.draft.startTime = text === "/skip" ? "09:30" : text;
    state.draft.category = "special_service";

    try {
      const created = await createChurchEvent(state.draft);
      clearState(chatId);
      await bot.sendMessage(chatId, `✅ <b>Event Created!</b>\n\n<b>${escapeHtml(created.title)}</b>\n📅 Date: ${created.startDate} at ${created.startTime}`, { parse_mode: "HTML" });
      const screen = await calendarListScreen();
      await renderScreen(bot, chatId, null, screen);
    } catch (err) {
      clearState(chatId);
      await bot.sendMessage(chatId, `❌ Failed to create event: ${err.message}`);
    }
  }
};
