import { renderScreen, escapeHtml } from "../ui.js";
import { clearState } from "../session.js";
import { COMMANDS, canUse } from "../commands.js";
import { redeemInviteToken } from "../../services/userService.js";

export const HELP_TOPICS = {
  overview: { title: "Administrator Guide", groups: ["general"] },
  members: { title: "People & memorials", groups: ["members"] },
  greetings: { title: "Greetings & templates", groups: ["greetings"] },
  bulletin: { title: "Weekly bulletin", groups: ["bulletin"] },
  events: { title: "Events & calendar", groups: ["events"] },
  tasks: { title: "Tasks", groups: ["tasks"] },
  scripture: { title: "Bible & custom verses", groups: ["scripture"] },
  system: { title: "Reports, access & settings", groups: ["reports", "settings", "access", "exports"] }
};
const available = (user, permission) => user === undefined || canUse(user, permission);
const btn = (text, callback_data, permission = null) => ({ text, callback_data, permission });
const visibleRows = (rows, user) => rows.map(row => row.filter(b => available(user, b.permission))
  .map(({permission: _permission, ...button}) => button)).filter(row => row.length);
const topicCommands = (topic, user) => Object.entries(COMMANDS).filter(([,spec]) =>
  !spec.public && !spec.hiddenHelp && HELP_TOPICS[topic].groups.includes(spec.group) && available(user, spec.permission));

export const helpScreen = (requested = "overview", user) => {
  const topic = Object.hasOwn(HELP_TOPICS, requested) ? requested : "overview";
  const entries = topicCommands(topic, user);
  const commands = entries.map(([name, spec]) =>
    `<code>${escapeHtml(spec.usage || "/" + name)}</code> — ${escapeHtml(spec.description)}`).join("\n");
  const keyboard = topic === "overview"
    ? Object.keys(HELP_TOPICS).filter(key => key !== "overview" && topicCommands(key, user).length)
      .map(key => [btn(HELP_TOPICS[key].title, `help:topic:${key}`)])
    : [[btn("All Topics", "help:topic:overview")]];
  keyboard.push([btn("Menu", "home:show")]);
  const hint = topic === "overview" ? "\n\nChoose a topic for shortcuts. Use /cancel to leave a form." : "";
  return { text: `<b>${HELP_TOPICS[topic].title}</b>\n\n${commands || "No commands available for this role."}${hint}`,
    keyboard: visibleRows(keyboard, user) };
};

export const homeScreen = user => {
  let webAppUrl = process.env.WEBAPP_URL || process.env.RENDER_EXTERNAL_URL || "";
  if (webAppUrl && !webAppUrl.startsWith("http")) webAppUrl = "https://" + webAppUrl;
  const rows = [
    [btn("Today's greetings", "review:summary", "canSendGreetings"), btn("Weekly bulletin", "bulletin:show", "canManageEvents")],
    [btn("People", "members:list:0:active", "canManageMembers"), btn("Events", "events:list", "canManageEvents")],
    [btn("Tasks", "tasks:list", "canManageTasks"), btn("Reports", "stats:show", "canViewAnalytics")],
    [btn("Bible & tools", "home:tools"), btn("Help", "help:topic:overview")]
  ];
  const keyboard = visibleRows(rows, user);
  if (webAppUrl.startsWith("https://")) keyboard.push([{ text: "Open web workspace", web_app: { url: webAppUrl } }]);
  return { text: "<b>Salem Primitive Baptist Church</b>\n\nChoose what you need to do.", keyboard };
};

export const toolsScreen = user => ({
  text: "<b>More tools</b>",
  keyboard: visibleRows([
    [btn("Bible lookup", "help:topic:scripture", "canSendGreetings"), btn("Upcoming celebrations", "upcoming:show:7", "canSendGreetings")],
    [btn("Custom verses", "bible:page:1:all", "canSendGreetings"), btn("Memorials", "memorial:page:1", "canManageMembers")],
    [btn("Templates", "templates:show", "canManageTemplates"), btn("Monthly calendar", "calendar:show:current", "canManageEvents")],
    [btn("Access & invitations", "users:list", "canManageUsers"), btn("Settings", "settings:show", "canEditSettings")],
    [btn("Exports & backup status", "export:run", "canExportData")],
    [btn("Menu", "home:show")]
  ], user)
});

export const registerHome = (bot, register) => {
  register("start", async (msg, match, user) => {
    if (msg.chat.type !== "private") return;
    const payload = match[1]?.trim();
    const userId = msg?.from?.id;

    // 1. Authorized leader: open menu
    if (user) {
      clearState(msg.chat.id);
      return await renderScreen(bot, msg.chat.id, null, homeScreen(user));
    }

    // 2. Invite token redemption: /start invite_<token>
    if (payload && payload.startsWith("invite_")) {
      const token = payload.replace("invite_", "").trim();
      const name = `${msg.from.first_name || ""} ${msg.from.last_name || ""}`.trim() || msg.from.username || "Church Leader";
      try {
        const user = await redeemInviteToken({
          token,
          telegramId: userId,
          name,
          username: msg.from.username || ""
        });

        clearState(msg.chat.id);
        const welcomeText = `🎉 <b>Welcome to Salem PBC!</b>\n\nவணக்கம் <b>${escapeHtml(user.name)}</b>!\nYour invitation has been accepted. You have been granted <b>${user.role === "staff" ? "Staff" : "Co-Admin"}</b> access to the church bot.\n\nTap below to open the main menu:`;
        await bot.sendMessage(msg.chat.id, welcomeText, {
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "🏠 Open Main Menu", callback_data: "home:show" }]]
          }
        });

        if (process.env.ADMIN_ID) {
          await bot.sendMessage(
            process.env.ADMIN_ID,
            `🔔 <b>New Leader Joined via Invite Link:</b>\n👤 <b>${escapeHtml(user.name)}</b> (@${escapeHtml(user.username || "N/A")})\nRole: <b>${escapeHtml(user.role)}</b>\nID: <code>${user.telegramId}</code>`,
            { parse_mode: "HTML" }
          ).catch(() => {});
        }
        return;
      } catch (err) {
        return await bot.sendMessage(
          msg.chat.id,
          `⚠️ <b>Invalid or Expired Invite Link</b>\n\n${escapeHtml(err.message)}.\nPlease ask the church administrator to send a fresh invite link.`,
          { parse_mode: "HTML" }
        );
      }
    }

    // 3. Unauthorized visitor: friendly access request prompt
    const name = `${msg.from?.first_name || ""} ${msg.from?.last_name || ""}`.trim() || msg.from?.username || "Friend";
    const promptText = `✝️ <b>Salem Primitive Baptist Church</b>\n<i>Church Management Bot (SPBC)</i>\n\nவணக்கம் <b>${escapeHtml(name)}</b>!\nThis bot is restricted to authorized church pastors, leaders, and staff.\n\nIf you are part of church leadership, tap below to request access. The administrator will be notified to approve you with a single tap.`;

    await bot.sendMessage(msg.chat.id, promptText, {
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          [{ text: "🙋‍♂️ Request Access / அனுமதி கோரவும்", callback_data: "auth:request" }]
        ]
      }
    });
  });

  register("help", async (msg, match, user) => {
    const raw = (match[1] || "").trim().toLowerCase();
    const aliases = { find: "members", memorials: "members", bible: "scripture", verses: "scripture", review: "greetings", templates: "greetings", calendar: "events", reports: "system", stats: "system", backup: "system", settings: "system", users: "system" };
    await renderScreen(bot, msg.chat.id, null, helpScreen((Object.hasOwn(aliases, raw) ? aliases[raw] : raw) || "overview", user));
  });
  register("ping", async msg => bot.sendMessage(msg.chat.id, "pong"));
  register("cancel", async (msg, _match, user, previousState) => {
    await renderScreen(bot, msg.chat.id, null, { ...homeScreen(user),
      text: previousState ? "Action cancelled.\n\n" + homeScreen(user).text : homeScreen(user).text });
  });
};

export const homeCallbacks = {
  "home:show": async ({ bot, chatId, messageId, user }) => {
    clearState(chatId);
    await renderScreen(bot, chatId, messageId, homeScreen(user));
  },
  "home:tools": async ({ bot, chatId, messageId, user }) => {
    clearState(chatId);
    await renderScreen(bot, chatId, messageId, toolsScreen(user));
  },
  "help:show": async ({ bot, chatId, messageId, user }) => {
    clearState(chatId);
    await renderScreen(bot, chatId, messageId, helpScreen("overview", user));
  },
  "help:topic": async ({ bot, chatId, messageId, args, user }) => {
    clearState(chatId);
    await renderScreen(bot, chatId, messageId, helpScreen(args[0] || "overview", user));
  }
};
