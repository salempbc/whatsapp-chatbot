import { generateWeeklyBulletin } from "../../services/bulletinService.js";
import { renderScreen } from "../ui.js";

export const bulletinScreen = async () => {
  const { htmlText, whatsappUrl, rawWhatsAppText } = await generateWeeklyBulletin();

  const keyboard = [
    [{ text: "📲 Share on WhatsApp", url: whatsappUrl }],
    [
      { text: "🔄 Refresh Bulletin", callback_data: "bulletin:refresh" },
      { text: "📋 Copyable Text", callback_data: "bulletin:raw" }
    ],
    [{ text: "🏠 Return to Dashboard", callback_data: "home:show" }]
  ];

  return {
    text: htmlText,
    keyboard,
    rawWhatsAppText
  };
};

export const bulletinCallbacks = {
  "bulletin:show": async ({ bot, chatId, messageId }) => {
    const screen = await bulletinScreen();
    await renderScreen(bot, chatId, messageId, screen);
  },
  "bulletin:refresh": async ({ bot, chatId, messageId }) => {
    const screen = await bulletinScreen();
    await renderScreen(bot, chatId, messageId, screen);
    return "✅ Bulletin updated";
  },
  "bulletin:raw": async ({ bot, chatId }) => {
    const { rawWhatsAppText } = await generateWeeklyBulletin();
    await bot.sendMessage(
      chatId,
      `<code>${rawWhatsAppText.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</code>`,
      { parse_mode: "HTML" }
    );
    return "📋 Copyable text sent";
  }
};
