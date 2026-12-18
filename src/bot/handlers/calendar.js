import { getMonthlyCalendar } from "../../services/eventService.js";
import { MONTH_NAMES,currentMonthMM,shiftMonth,renderScreen,escapeHtml,pageOf,pager,panel,button,menu } from "../ui.js";
const screen=async(mm,page)=>{
  const cal=await getMonthlyCalendar(mm);
  const entries=Object.entries(cal.birthdays).flatMap(([day,names])=>names.map(name=>({day,name,type:"Birthday"})));
  for(const [day,names] of Object.entries(cal.weddings)){
    const seen=new Set();
    for(const name of names){
      const key=name.split(" & ").sort().join(" & ");
      if(!seen.has(key)){seen.add(key);entries.push({day,name,type:"Anniversary"});}
    }
  }
  entries.sort((a,b)=>Number(a.day)-Number(b.day)||a.type.localeCompare(b.type)||a.name.localeCompare(b.name));
  const p=pageOf(entries,page,10);
  return panel(MONTH_NAMES[Number(mm)-1]+" · Celebrations",p.label+"\n\n"+(p.items.map(e=>`<b>${escapeHtml(e.day)} ${MONTH_NAMES[Number(mm)-1].slice(0,3)}</b> · ${e.type}\n${escapeHtml(e.name)}`).join("\n\n")||"No birthdays or anniversaries recorded for this month."),
    [...pager(p.page,p.pages,n=>`calendar:show:${mm}:${n}`),[button("‹ "+MONTH_NAMES[Number(shiftMonth(mm,-1))-1],`calendar:show:${shiftMonth(mm,-1)}`),button(MONTH_NAMES[Number(shiftMonth(mm,1))-1]+" ›",`calendar:show:${shiftMonth(mm,1)}`)],[button("This month","calendar:show:current"),button("Church agenda","events:list")],[menu()]]);
};
export const calendarCallbacks={"calendar:show":async({bot,chatId,messageId,args})=>{const mm=/^(0[1-9]|1[0-2])$/.test(args[0])?args[0]:currentMonthMM();await renderScreen(bot,chatId,messageId,await screen(mm,args[1]));}};
