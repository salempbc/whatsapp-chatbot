import { getChurchStatistics, getDataQualityReport } from "../../services/reportService.js";
import { renderScreen, escapeHtml, pageOf, pager } from "../ui.js";

export const statsScreen = async () => {
  const stats = await getChurchStatistics();
  const m = stats.membership;
  const t = stats.tasks;
  const e = stats.events;
  const g = stats.greetings;

  const text =
`<b>Church reports</b>

<blockquote><b>Membership Base</b>
• Active Members : <b>${m.activeCount}</b>
• Inactive / Left : <b>${m.inactiveCount}</b>
• Transferred     : <b>${m.transferredCount}</b>
• Archived        : <b>${m.archivedCount}</b>
• Unique Families : <b>${m.familiesCount}</b>
• Married Couples : <b>${m.marriedCount}</b>
• Children        : <b>${m.childrenCount}</b>

<b>Gender Breakdown</b>
• Male : <b>${m.gender.male}</b> | Female : <b>${m.gender.female}</b>

<b>Programs & Events</b>
• Upcoming Events : <b>${e.upcoming}</b>
• Total Scheduled : <b>${e.total}</b>

<b>Administrative Tasks</b>
• Open Tasks      : <b>${t.open}</b>
• Overdue Tasks   : <b>${t.overdue}</b>
• Completed       : <b>${t.completed}</b> (${t.completionRate}%)

<b>Celebrations (This Year)</b>
• Prepared Wishes : <b>${g.totalPrepared}</b>
• Marked shared: <b>${g.sharedCount}</b></blockquote>`;

  const keyboard = [
    [{ text: "Data quality", callback_data: "stats:quality" }],
    [{ text: "Menu", callback_data: "home:show" }]
  ];

  return { text, keyboard };
};

export const statsCallbacks = {
  "stats:show": async ({ bot, chatId, messageId }) => {
    const screen = await statsScreen();
    await renderScreen(bot, chatId, messageId, screen);
  },
  "stats:quality": async ({ bot, chatId, messageId,args }) => {
    const report = await getDataQualityReport();
    let text = `<b>Member data quality</b>\n\n`;
    text += `• Current check score: <b>${report.totalChecked ? report.healthScore + "%" : "Not available (no records)"}</b>\n`;
    text += `• Total Records: <b>${report.totalChecked}</b>\n`;
    text += `• Flagged Issues: <b>${report.issuesFound}</b>\n\n`;

    const p=pageOf(report.issues,args[0],8);
    if (report.issues.length) {
      text += `<blockquote>`;
      p.items.forEach((iss, idx) => {
        text += `${p.page*8+idx + 1}. [${iss.severity}] <b>${escapeHtml(iss.memberName)}</b>: ${escapeHtml(iss.issue)}\n`;
      });
      text += `</blockquote>`;
    } else {
      text += report.totalChecked ? "No issues found by the current checks." : "No member records to inspect.";
    }

    await renderScreen(bot, chatId, messageId, {
      text: text+"\n\n"+p.label,
      keyboard: [
        ...pager(p.page,p.pages,n=>`stats:quality:${n}`),
        [{ text: "General Analytics", callback_data: "stats:show" }],
        [{ text: "Menu", callback_data: "home:show" }]
      ]
    });
  }
};
