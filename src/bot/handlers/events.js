import ChurchEvent from "../../models/ChurchEvent.js";
import { getUnifiedEventsForRange, createChurchEvent, cancelChurchEvent } from "../../services/churchCalendarService.js";
import { churchDate } from "../../services/eventService.js";
import { renderScreen, escapeHtml, dateKeyboard, isIsoDate, pageOf, pager, button, menu, panel, detail, statusLabel } from "../ui.js";
import { setState, getState, clearState } from "../session.js";

const actor=msg=>msg?.from?.first_name || "Admin";
export const calendarListScreen=async(page=0,range=30)=>{
  range=[7,30,90].includes(Number(range))?Number(range):30;
  const today=churchDate().iso;
  const end=new Date(today+"T00:00:00Z"); end.setUTCDate(end.getUTCDate()+range);
  const events=await getUnifiedEventsForRange(today,end.toISOString().slice(0,10));
  const p=pageOf(events,page,6);
  return panel("Church agenda",`Next ${range} days · IST\n${p.label}\n\n`+(p.items.map(e=>`<b>${escapeHtml(e.title)}</b>\n${escapeHtml(e.startDate)}${e.isAllDay?" · All day":e.startTime?" · "+escapeHtml(e.startTime):""} · ${escapeHtml(e.venue||"Church")}`).join("\n\n")||"No scheduled church events."),
    [[button("Add event","events:add:start")],...p.items.map(e=>[button(e.title,`events:open:${e._id}`)]),...pager(p.page,p.pages,n=>`events:list:${n}:${range}`),
    [7,30,90].map(n=>button((n===range?"• ":"")+n+" days",`events:list:0:${n}`)),[button("Celebration calendar","calendar:show:current"),menu()]]);
};
const eventScreen=e=>panel(e.title,[detail("Date",e.startDate),detail("Time",e.isAllDay?"All day":(e.startTime||"—")+" IST"),detail("Venue",e.venue||"Church"),detail("Category",statusLabel(e.category)),detail("Status",statusLabel(e.status||"scheduled")),e.organizer?detail("Organizer",e.organizer):"",e.description?escapeHtml(e.description):""].filter(Boolean).join("\n"),
  [...(["scheduled","draft",undefined].includes(e.status)?[[button("Cancel event",`events:confirmcancel:${e._id}`)]]:[]),[button("Agenda","events:list"),menu()]]);
export const eventsCallbacks={
  "events:list":async({bot,chatId,messageId,args})=>{clearState(chatId);await renderScreen(bot,chatId,messageId,await calendarListScreen(args[0],args[1]));},
  "events:open":async({bot,chatId,messageId,args})=>{clearState(chatId);const e=await ChurchEvent.findById(args[0]);await renderScreen(bot,chatId,messageId,e?eventScreen(e):panel("Event unavailable","It may have been removed.",[[button("Agenda","events:list")]]));},
  "events:confirmcancel":async({bot,chatId,messageId,args})=>{
    const e=await ChurchEvent.findById(args[0]); if(!e||!["scheduled","draft"].includes(e.status))return "Event is no longer scheduled.";
    await renderScreen(bot,chatId,messageId,panel("Cancel event?",escapeHtml(e.title)+"\nThis removes it from the upcoming agenda.",[[button("Cancel event",`events:cancel:${e._id}`),button("Keep event",`events:open:${e._id}`)]]));
  },
  "events:cancel":async ctx=>{const e=await ChurchEvent.findById(ctx.args[0]);if(!e||!["scheduled","draft"].includes(e.status))return "Event is no longer scheduled.";await cancelChurchEvent(e._id,actor(ctx.query));await eventsCallbacks["events:open"](ctx);},
  "events:add:start":async({bot,chatId,messageId})=>{setState(chatId,{type:"events.addTitle",draft:{}});await renderScreen(bot,chatId,messageId,panel("New event · 1 of 3","Enter the event title.",[[button("Cancel","events:list")]]));},
  "events:date":async({bot,chatId,args})=>{const state=getState(chatId);if(state?.type!=="events.addDate")return "This form has expired.";return eventsStateHandlers["events.addDate"]({bot,chatId,text:args[0],state});},
  "events:time":async({bot,chatId,args,query})=>{const state=getState(chatId);if(state?.type!=="events.addTime")return "This form has expired.";return eventsStateHandlers["events.addTime"]({bot,chatId,text:args[0]==="skip"?"/skip":args[0]+":"+args[1],state,msg:query});}
};
export const eventsStateHandlers={
  "events.addTitle":async({bot,chatId,text,state})=>{
    if(!text.trim()||text.length>200)return bot.sendMessage(chatId,"Enter an event title up to 200 characters.");
    setState(chatId,{...state,type:"events.addDate",draft:{title:text}});
    await renderScreen(bot,chatId,null,panel("New event · 2 of 3",escapeHtml(text)+"\n\nChoose a date or type YYYY-MM-DD.",dateKeyboard("events:date").inline_keyboard.map(row=>row.map(b=>b.callback_data==="home:show"?button("Cancel","events:list"):b))));
  },
  "events.addDate":async({bot,chatId,text,state})=>{
    if(!isIsoDate(text))return bot.sendMessage(chatId,"Enter a valid date in YYYY-MM-DD format.");
    setState(chatId,{...state,type:"events.addTime",draft:{...state.draft,startDate:text}});
    await renderScreen(bot,chatId,null,panel("New event · 3 of 3",detail("Date",text)+"\n\nChoose a time or type HH:MM (IST).",[[button("09:30","events:time:skip"),button("18:30","events:time:18:30")],[button("Cancel","events:list")]]));
  },
  "events.addTime":async({bot,chatId,text,state,msg})=>{
    if(text!=="/skip"&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(text))return bot.sendMessage(chatId,"Enter a valid 24-hour time, e.g. 18:30, or /skip for 09:30.");
    const created=await createChurchEvent({...state.draft,startTime:text==="/skip"?"09:30":text,category:"special_service"},actor(msg));
    clearState(chatId);await renderScreen(bot,chatId,null,eventScreen(created));
  }
};
