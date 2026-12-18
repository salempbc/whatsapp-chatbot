import { getUpcomingEvents,churchDate } from "../../services/eventService.js";
import { renderScreen,escapeHtml,pageOf,pager,panel,button,menu } from "../ui.js";
const screen=async(days,page)=>{
  const {birthdays,weddings}=await getUpcomingEvents(days);
  const today=churchDate().dateKey;
  const entries=[...birthdays.map(b=>({date:b.mmdd,name:b.member.name,type:"Birthday"})),...weddings.map(w=>({date:w.mmdd,name:w.member.name+" & "+(w.member.spouseName||"Spouse"),type:"Anniversary"}))];
  // December → January must retain chronological order.
  entries.sort((a,b)=>Number(a.date<today)-Number(b.date<today)||a.date.localeCompare(b.date)||a.name.localeCompare(b.name));
  const p=pageOf(entries,page,10);
  return panel("Upcoming celebrations",`Next ${days} days · ${p.label}\n\n`+(p.items.map(e=>`<b>${escapeHtml(e.date)}</b> · ${e.type}\n${escapeHtml(e.name)}`).join("\n\n")||"No upcoming celebrations in this period."),
    [...pager(p.page,p.pages,n=>`upcoming:show:${days}:${n}`),[7,14,30].map(n=>button((n===days?"• ":"")+n+" days",`upcoming:show:${n}`)),[button("Today's greetings","review:summary"),menu()]]);
};
export const upcomingCallbacks={"upcoming:show":async({bot,chatId,messageId,args})=>{const days=[7,14,30].includes(Number(args[0]))?Number(args[0]):7;await renderScreen(bot,chatId,messageId,await screen(days,args[1]));}};
