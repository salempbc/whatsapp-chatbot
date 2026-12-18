import { getAuthoritativeUser } from "../services/userService.js";
import { COMMANDS, parseCommand, canUse, SKIPPABLE_STATES, canClearField } from "./commands.js";
import { withScreenContext } from "./ui.js";
import { getState, clearState } from "./session.js";
import { homeCallbacks, registerHome } from "./handlers/home.js";
import { membersCallbacks, membersStateHandlers, handlePhotoUpload, searchMembers } from "./handlers/members.js";
import { templatesCallbacks, templatesStateHandlers } from "./handlers/templates.js";
import { calendarCallbacks } from "./handlers/calendar.js";
import { exportCallbacks } from "./handlers/export.js";
import { upcomingCallbacks } from "./handlers/upcoming.js";
import { statsCallbacks } from "./handlers/stats.js";
import { settingsCallbacks, settingsStateHandlers } from "./handlers/settings.js";
import { reviewCallbacks, reviewStateHandlers } from "./handlers/review.js";
import { eventsCallbacks, eventsStateHandlers } from "./handlers/events.js";
import { tasksCallbacks, tasksStateHandlers, registerTasks } from "./handlers/tasks.js";
import { bulletinCallbacks } from "./handlers/bulletin.js";
import { usersCallbacks } from "./handlers/users.js";
import { bibleCallbacks, bibleStateHandlers, registerBible } from "./handlers/bible.js";
import { memorialCallbacks, memorialStateHandlers, registerMemorial } from "./handlers/memorial.js";

const callbackRoutes = {
  ...homeCallbacks,
  ...membersCallbacks,
  ...templatesCallbacks,
  ...calendarCallbacks,
  ...exportCallbacks,
  ...upcomingCallbacks,
  ...statsCallbacks,
  ...settingsCallbacks,
  ...reviewCallbacks,
  ...eventsCallbacks,
  ...tasksCallbacks,
  ...bulletinCallbacks,
  ...usersCallbacks,
  ...bibleCallbacks,
  ...memorialCallbacks
};

const stateRoutes = {
  ...membersStateHandlers,
  ...bibleStateHandlers,
  ...memorialStateHandlers,
  ...templatesStateHandlers,
  ...settingsStateHandlers,
  ...reviewStateHandlers,
  ...eventsStateHandlers,
  ...tasksStateHandlers
};

import { captureError } from "../services/errorLogService.js";

export const resolveCallbackHandler = (callbackData, routes = callbackRoutes) => {
  if (!callbackData) return { handler: null, args: [] };

  // 1. Check exact full match (e.g., "events:add:start", "tasks:add:start", "auth:approve")
  if (Object.hasOwn(routes, callbackData)) {
    return { handler: routes[callbackData], args: [] };
  }

  // 2. Progressive prefix matching from longest prefix to shortest
  const parts = callbackData.split(":");
  for (let i = parts.length - 1; i >= 1; i--) {
    const routeKey = parts.slice(0, i).join(":");
    if (Object.hasOwn(routes, routeKey)) {
      return { handler: routes[routeKey], args: parts.slice(i) };
    }
  }

  return { handler: null, args: [] };
};

export const permissionForBotRoute = route => {
  if (/^members:(?:trash|trashed|restore|delete|delyes)(?::|$)/.test(route)) return "canDeleteMembers";
  if (/^memorial:(?:confirmdelete|delete)(?::|$)/.test(route)) return "canDeleteMembers";
  if (/^bible:(?:add|confirmdelete|delete)(?::|$)/.test(route)||route==="bible.add")return "canManageTemplates";
  const group = route.split(/[:.]/)[0];
  return { members:"canManageMembers", addmember:"canManageMembers", templates:"canManageTemplates", events:"canManageEvents", calendar:"canManageEvents", tasks:"canManageTasks", stats:"canViewAnalytics", export:"canExportData", upcoming:"canSendGreetings", review:"canSendGreetings", settings:"canEditSettings", users:"canManageUsers", auth:"canManageUsers", bible:"canSendGreetings", memorial:"canManageMembers", bulletin:"canManageEvents" }[group];
};
// One authorization decision per update, using current database permissions.
export const registerRouter = (bot, { lookupUser = getAuthoritativeUser, getBotUsername = () => process.env.BOT_USERNAME || "" } = {}) => {
  const getUser = async id => lookupUser(id).catch(() => null);
  const commands = new Map(), pending = new Map();
  // Serialize updates per private chat, so rapid button taps cannot submit the same draft twice.
  const serial = (id, fn) => {
    const previous = pending.get(id) || Promise.resolve();
    const next = previous.catch(() => {}).then(fn);
    pending.set(id, next);
    return next.finally(() => { if (pending.get(id) === next) pending.delete(id); });
  };
  const view = (user, fn) => withScreenContext(route => route === "auth:request" || canUse(user, permissionForBotRoute(route)), fn);

  const register = (name, handler) => {
    if (!Object.hasOwn(COMMANDS, name) || commands.has(name)) throw new Error(`Duplicate or unknown bot command: ${name}`);
    commands.set(name, handler);
  };
  registerHome(bot, register);
  registerBible(bot, register);
  registerMemorial(bot, register);
  registerTasks(bot, register);
  register("find", (msg, match) => searchMembers(bot, msg.chat.id, match[1]));
  register("members", (msg, match, user) => match[1]
    ? searchMembers(bot, msg.chat.id, match[1])
    : membersCallbacks["members:list"]({ bot, chatId: msg.chat.id, args: ["0", "active"], user }));
  register("upcoming", (msg, match, user) => upcomingCallbacks["upcoming:show"]({
    bot, chatId: msg.chat.id, args: [match[1] || "7"], user
  }));

  for (const [name, spec] of Object.entries(COMMANDS)) {
    if (spec.stateOnly) continue;
    if (spec.route ? !resolveCallbackHandler(spec.route).handler : !commands.has(name)) {
      throw new Error(`Missing bot command handler: ${name}`);
    }
  }

  bot.on("callback_query", q => serial(q.message?.chat?.id, async () => {
    if (!q.data || !q.message || q.message.chat.type !== "private") return;

    const chatId = q.message.chat.id;
    const messageId = q.message.message_id;

    // Allow public access request button; all other actions require admin privileges
    const isPublicCallback = q.data === "auth:request";
    const user = isPublicCallback ? null : await getUser(q.from?.id);
    if (!isPublicCallback && !canUse(user, permissionForBotRoute(q.data))) {
      bot.answerCallbackQuery(q.id, { text: "Unauthorized access", show_alert: true }).catch(() => {});
      return;
    }

    const { handler, args } = resolveCallbackHandler(q.data, callbackRoutes);
    if (!handler) {
      console.warn(`⚠️ Unhandled callback route: [${q.data}]`);
      bot.answerCallbackQuery(q.id, { text: "Unknown or obsolete action" }).catch(() => {});
      return;
    }

    let answered = false;
    const answer = opts => { if (answered) return; answered = true; return bot.answerCallbackQuery(q.id, opts).catch(() => {}); };
    const timer = setTimeout(() => answer(), 900);
    try {
      if (/^(?:home:|help:|members:(?:list|new|family|familyid|trash|trashed|open|edit)|tasks:(?:list|overdue|open)|events:(?:list|open)|review:(?:summary|item)|bible:page|calendar:|upcoming:|stats:|export:|bulletin:|users:|templates:(?:show|type|list|view)|memorial:)/.test(q.data)) clearState(chatId);
      const toast = await view(user, () => handler({ bot, chatId, messageId, args, query: q, user }));
      if (typeof toast === "string") {
        answer({ text: toast });
      } else {
        answer();
      }
    } catch (err) {
      if (!/message is not modified/i.test(err.message)) {
        console.error(`❌ Callback error [${q.data}]:`, err.message);
        captureError({
          error: err,
          source: "telegram",
          endpoint: `callback:${q.data.split(":").slice(0,2).join(":")}`,
          userId: String(q.from?.id || chatId),
          userName: [q.from?.first_name, q.from?.last_name].filter(Boolean).join(" ") || q.from?.username || "",
          context: { messageId }
        }).catch(() => {});

        bot.sendMessage(chatId, "Could not complete this action. Try again or type /menu.").catch(() => {});
      }
      answer({ text: "Could not complete action" });
    } finally { clearTimeout(timer); }
  }));

  bot.on("message", msg => serial(msg.chat?.id, async () => {
    if (!msg.text || msg.chat.type !== "private" || !msg.from?.id) return;
    const chatId = msg.chat.id;
    const text = msg.text.trim();
    const command = parseCommand(text, getBotUsername());
    if (command?.ignored) return;
    const state = getState(chatId);
    // Ordinary chatter outside an active form needs no DB lookup.
    if (!command && !state && !text.startsWith("/")) return;
    const user = await getUser(msg.from.id);

    if (command?.name === "start" && !command.invalid) {
      try { await view(user, () => commands.get("start")(msg, command.args, user, state)); }
      catch (err) {
        console.error("Bot start failed:", err.message);
        await bot.sendMessage(chatId, "Could not open the menu. Try /start again.").catch(() => {});
      }
      return;
    }
    if (!user) return;
    if (text.startsWith("/") && (!command || command.unknown)) {
      await bot.sendMessage(chatId, "Unknown command. Type /help to see available commands.").catch(() => {});
      return;
    }

    try {
      if (command && !command.spec.stateOnly) {
        const { name, spec, invalid, args } = command;
        if (!canUse(user, spec.permission) || (spec.route && !canUse(user, permissionForBotRoute(spec.route)))) {
          await bot.sendMessage(chatId, "You do not have access to this action.");
          return;
        }
        if (invalid) {
          await bot.sendMessage(chatId, `Usage: ${spec.usage || "/" + name}`);
          return;
        }
        // Only a valid, authorized command replaces a previous wizard.
        clearState(chatId);
        if (spec.route) {
          const route = resolveCallbackHandler(spec.route);
          await view(user, () => route.handler({ bot, chatId, messageId: null, args: route.args, user, msg }));
        } else await view(user, () => commands.get(name)(msg, args, user, state));
        return;
      }
      if (command?.spec.stateOnly && (command.invalid || !state || (command.name === "skip" ? !SKIPPABLE_STATES.has(state.type) : !canClearField(state)))) {
        await bot.sendMessage(chatId, "This option is not available at this step. Use /cancel to leave the current form.");
        return;
      }
      if (!state || !canUse(user, permissionForBotRoute(state.type))) return;
      const handler = stateRoutes[state.type];
      if (!handler) return;
      await view(user, () => handler({ bot, chatId, text: command?.spec.stateOnly ? "/" + command.name : text, state, msg, user }));
    } catch (err) {
      const endpoint = command ? `command:${command.name}` : `state:${state?.type}`;
      console.error(`Bot input error [${endpoint}]:`, err.message);
      // Do not log raw commands, invite tokens, member search values or draft text.
      captureError({ error: err, source: "telegram", endpoint, userId: String(msg.from.id) }).catch(() => {});
      clearState(chatId);
      await bot.sendMessage(chatId, "Could not complete this action. Try again or type /menu.").catch(() => {});
    }
  }));

  bot.on("photo", msg => serial(msg.chat?.id, async () => {
    if (msg.chat.type !== "private" || !canUse(await getUser(msg.from?.id), "canManageMembers")) return;

    const chatId = msg.chat.id;
    const state = getState(chatId);
    if (!state || state.type !== "members.photo") return;

    try {
      const fileId = msg.photo[msg.photo.length - 1].file_id;
      await handlePhotoUpload({ bot, chatId, fileId, state });
    } catch (err) {
      console.error("❌ Photo save error:", err.message);
      captureError({
        error: err,
        source: "telegram",
        endpoint: "photo:upload",
        userId: String(msg.from?.id || chatId),
        userName: [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(" ") || msg.from?.username || "",
        context: { stateType: state.type }
      }).catch(() => {});

      clearState(chatId);
      bot.sendMessage(chatId, "❌ Could not save photo").catch(() => {});
    }
  }));
};
