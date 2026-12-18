import fs from "fs";
import Member from "../../models/Member.js";
import { exportMembersToCSV } from "../../services/exportService.js";
import { verifyBackupIntegrity } from "../../services/backupService.js";
import { renderScreen } from "../ui.js";

const exportOptionsScreen = () => ({
  text: "<b>Exports & backup</b>\n<i>Member CSV exports contain personal information. Share only with authorized staff.</i>",
  keyboard: [
    [{ text: "Active members only (CSV)", callback_data: "export:run:active" }],
    [{ text: "All members (CSV)",         callback_data: "export:run:all"    }],
    [{ text: "Married members (CSV)", callback_data: "export:run:married"}],
    [{ text: "Check encrypted backup", callback_data: "export:backup" }],
    [{ text: "Home",                callback_data: "home:show"         }]
  ]
});

export const exportCallbacks = {
  "export:run": async ({ bot, chatId, messageId, args }) => {
    /* No filter arg → show options */
    if (!args[0]) {
      return renderScreen(bot, chatId, messageId, exportOptionsScreen());
    }

    const filter = args[0];
    if (!["active","all","married"].includes(filter)) return renderScreen(bot,chatId,messageId,exportOptionsScreen());

    let query = { isDeleted: { $ne: true } };
    if (filter === "active")  query.isActive = { $ne: false };
    if (filter === "married") { query.isActive = { $ne: false }; query.isMarried = true; }

    const members = await Member.find(query).sort({ name: 1 });

    if (!members.length) {
      return renderScreen(bot, chatId, messageId, {
        text: "<blockquote><i>No members found matching this filter.</i></blockquote>",
        keyboard: [[{ text: "Back", callback_data: "export:run" }]]
      });
    }

    await renderScreen(bot, chatId, messageId, {
      text: `<b>Generating Report...</b>\n<i>Processing ${members.length} records. Please wait.</i>`,
      keyboard: []
    });

    const filePath = await exportMembersToCSV(members, filter);
    try { await bot.sendDocument(chatId, filePath, { caption: `Member export — ${filter} (${members.length} records)` }); } finally { fs.unlink(filePath, () => {}); }
    
    // Clean up loading text
    await renderScreen(bot, chatId, messageId, {
      text: `<b>Report Generated</b>\n<i>Exported ${members.length} records.</i>`,
      keyboard: [[{ text: "Back", callback_data: "export:run" }]]
    });


  },

  "export:backup": async ({ bot, chatId, messageId }) => {
    const health = await verifyBackupIntegrity().catch(() => ({healthy:false}));
    await renderScreen(bot, chatId, messageId, {
      text: health.healthy
        ? "<b>Encrypted backup authenticated</b>\nPerform a separate restore rehearsal before relying on recovery."
        : "<b>No verified local encrypted backup</b>\nCheck the scheduled backup workflow. Database archives are not sent through Telegram.",
      keyboard: [[{ text: "Back", callback_data: "export:run" }]]
    });
  }
};
