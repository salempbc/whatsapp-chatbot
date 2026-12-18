import TelegramBot from "node-telegram-bot-api";
import crypto from "crypto";
import { menuCommands } from "./commands.js";
import { registerRouter } from "./router.js";
import { sendMemberPhoto } from "../services/photoStorage.js";

let bot;

export const getBotInstance = () => bot;

/* Shared secret Telegram echoes back in X-Telegram-Bot-Api-Secret-Token */
export const getWebhookSecret = () =>
  process.env.WEBHOOK_SECRET ||
  crypto.createHash("sha256").update("webhook:" + (process.env.BOT_TOKEN || "")).digest("hex").slice(0, 48);

/* 🛡️ Smart Queue (Anti-Ban 20 msgs/min limit) */
const messageQueue = [];
let isProcessingQueue = false;

const processQueue = async () => {
  if (isProcessingQueue || messageQueue.length === 0) return;
  isProcessingQueue = true;
  
  while (messageQueue.length > 0) {
    const task = messageQueue.shift();
    try { await task(); } catch (err) { console.error("❌ Queue send error:", err.message); }
    await new Promise(r => setTimeout(r, 3100));
  }
  isProcessingQueue = false;
};

export const initTelegram = () => {
  if (!process.env.BOT_TOKEN) {
    console.error("❌ BOT_TOKEN is missing! Bot cannot start.");
    return;
  }

  let domain = process.env.WEBAPP_URL || process.env.RENDER_EXTERNAL_URL || "";
  if (domain && !domain.startsWith("http")) domain = "https://" + domain;
  
  if (domain) {
    bot = new TelegramBot(process.env.BOT_TOKEN);
    bot
      .setWebHook(`${domain}/api/bot-webhook`, { secret_token: getWebhookSecret() })
      .then(() => console.log(`🔗 Webhook set to ${domain}/api/bot-webhook`))
      .catch((err) => console.error("❌ setWebHook failed:", err.message));
  } else {
    bot = new TelegramBot(process.env.BOT_TOKEN, { polling: true });
    bot.on("polling_error", (err) => console.error("❌ Telegram polling error:", err.message));
    console.log("⚠️ No domain found, falling back to polling");
  }

  // Resilient Telegram client error listeners
  bot.on("error", (err) => console.error("❌ Telegram client error:", err.message));
  bot.on("webhook_error", (err) => console.error("❌ Telegram webhook error:", err.message));

  // Replace the old global menu; legacy commands still resolve when typed.
  bot.setMyCommands(menuCommands())
    .then(() => console.log("Telegram command menu updated"))
    .catch(err => console.error("Telegram command menu update failed:", err.message));

  let botUsername = process.env.BOT_USERNAME || "";
  if (!botUsername) bot.getMe().then(me => { botUsername = me.username; })
    .catch(err => console.error("Telegram username lookup failed:", err.message));
  registerRouter(bot, { getBotUsername: () => botUsername });

  console.log("🚀 Telegram CMS READY (SPBC 2.1 Admin Engine)");
};

export const handleWebhook = (body) => {
  if (bot && body) {
    try {
      bot.processUpdate(body);
    } catch (err) {
      console.error("❌ Error processing webhook update:", err.message);
    }
  }
};

/* SEND to admin only (private interaction) */
export const sendAdminMessage = async (text, options = {}) => {
  if (!bot || !process.env.ADMIN_ID) return;
  try {
    await bot.sendMessage(process.env.ADMIN_ID, text, { parse_mode: "HTML", ...options });
  } catch (err) {
    console.error("❌ Failed to send admin message:", err.message);
  }
};

/* Explicit target send */
export const sendMessage = async (text, member = null) => {
  if (!bot) return;

  const targetChat = process.env.ADMIN_ID || process.env.CHAT_ID;
  if (!targetChat) return;

  return new Promise((resolve) => {
    messageQueue.push(async () => {
      try {
        if (member?.photo) {
          await sendMemberPhoto(bot,targetChat,member.photo,String(text||"").replace(/<[^>]*>/g,""));
        } else {
          await bot.sendMessage(targetChat, text, { parse_mode: "HTML" });
        }
      } catch (e) {
        console.error("Message send failed:", e.message);
      }
      resolve();
    });
    processQueue();
  });
};

export const waitForQueueToDrain = async () => {
  if (messageQueue.length === 0 && !isProcessingQueue) return;
  console.log("⏳ Waiting for message queue to drain before shutdown...");
  while (messageQueue.length > 0 || isProcessingQueue) {
    await new Promise(r => setTimeout(r, 500));
  }
  console.log("✅ Message queue drained.");
};

/* STOP */
export const stopTelegram = async () => {
  if (!bot) return;
  if (bot.isPolling()) await bot.stopPolling();
};
