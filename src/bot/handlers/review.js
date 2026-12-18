import Member from "../../models/Member.js";
import { greetingPortraitFilter,sendGreetingPortrait } from "../../services/portraitGreetingService.js";
import GreetingLog,{GREETING_STATUS as S} from "../../models/GreetingLog.js";
import { churchDate } from "../../services/eventService.js";
import { prepareTodayGreetings,regenerateGreeting,markGreetingAsShared,skipGreeting,updateGreetingText } from "../../services/greetingService.js";
import { renderScreen,escapeHtml,panel,button,menu,pageOf,pager,detail,messageParts } from "../ui.js";
import { setState,clearState } from "../session.js";
const handled=g=>[S.MARKED_AS_SHARED,S.SKIPPED].includes(g.status);
const label=g=>({[S.MARKED_AS_SHARED]:"Marked shared",[S.SKIPPED]:"Skipped",[S.EDITED]:"Edited",[S.FAILED]:"Failed",[S.GENERATING]:"Generating",[S.PENDING]:"Pending"})[g.status]||"Ready";
const name=g=>g.memberName+(g.spouseName?" & "+g.spouseName:"");
const styles=["pastoral","heartfelt","short","formal"];
export const reviewSummaryScreen=async(filter="all",page=0)=>{
  if(!["all","pending","handled"].includes(filter))filter="all";
  const date=churchDate();
  const greetings=await GreetingLog.find({dateKey:date.dateKey,year:Number(date.iso.slice(0,4))}).sort({createdAt:1});
  const pending=greetings.filter(g=>!handled(g)).length;
  const p=pageOf(greetings.filter(g=>filter==="all"||(filter==="pending"?!handled(g):handled(g))),page,6);
  const body=`${date.iso} · IST\n${pending} to review · ${greetings.length-pending} handled\n${p.label}\n\n`+(p.items.map(g=>`<b>${escapeHtml(name(g))}</b>\n${g.type==="wedding"?"Anniversary":"Birthday"} · ${label(g)}`).join("\n\n")||(!greetings.length?"No drafts yet. Prepare today's greetings to check for celebrations.":"Nothing in this view."));
  return panel("Today's greetings",body,[[button(greetings.length?"Refresh drafts":"Prepare drafts","review:refresh")],...p.items.map(g=>[button(name(g),`review:item:${g._id}`)]),...pager(p.page,p.pages,n=>`review:summary:${filter}:${n}`),["all","pending","handled"].map(key=>button((key===filter?"• ":"")+key[0].toUpperCase()+key.slice(1),`review:summary:${key}:0`)),[button("Upcoming","upcoming:show:7"),menu()]]);
};
export const reviewItemScreen=async id=>{
  const g=await GreetingLog.findById(id);
  if(!g)return panel("Greeting unavailable","",[[button("Greetings","review:summary")]]);
  const idStr=String(g._id);
  const rows=[];
  if(g.text){
    const url="https://api.whatsapp.com/send?text="+encodeURIComponent(g.text);
    rows.push([...(url.length<3000?[{text:"Open WhatsApp",url}]:[]),button("Copy text",`review:copy:${idStr}`)]);
  }
  const portrait=await Member.exists({...greetingPortraitFilter(g.memberId),photo:{$exists:true,$nin:["",null]}});
  if(portrait)rows.push([button("Photo and greeting",`review:photo:${idStr}`)]);
  if(!handled(g))rows.push([button("Edit",`review:edit:${idStr}`),button("Change style",`review:style:${idStr}`)],[button("Regenerate",`review:regen:${idStr}`),button("Skip",`review:skip:${idStr}`)],[button("Mark shared",`review:confirmshare:${idStr}`)]);
  rows.push([button("Greetings","review:summary"),menu()]);
  return panel(name(g),[detail("Celebration",g.type==="wedding"?"Anniversary":"Birthday"),detail("Status",label(g)),detail("Style",g.style||"pastoral"),"",(g.text?escapeHtml(g.text):"No text prepared yet.")].join("\n"),rows);
};
const active=async id=>{const g=await GreetingLog.findById(id);return g&&!handled(g)?g:null;};
const show=async({bot,chatId,messageId,args})=>{clearState(chatId);await renderScreen(bot,chatId,messageId,await reviewItemScreen(args[0]));};
const change=async(ctx,fn)=>{if(!await active(ctx.args[0]))return "Greeting already handled or unavailable.";await fn(ctx.args[0]);await show(ctx);};
export const reviewCallbacks={
  "review:summary":async({bot,chatId,messageId,args})=>{clearState(chatId);await renderScreen(bot,chatId,messageId,await reviewSummaryScreen(args[0],args[1]));},
  "review:refresh":async({bot,chatId,messageId})=>{clearState(chatId);await prepareTodayGreetings();await renderScreen(bot,chatId,messageId,await reviewSummaryScreen());},
  "review:item":show,
  "review:photo":async({bot,chatId,args})=>{const g=await GreetingLog.findById(args[0]);if(!g)return "Greeting unavailable.";try{if(!await sendGreetingPortrait(bot,chatId,g))return "No approved photo available.";}catch{return "Photo unavailable; the greeting text can still be copied."; }},
  "review:copy":async({bot,chatId,args})=>{const g=await GreetingLog.findById(args[0]);if(!g?.text)return "No greeting text.";for(const part of messageParts(g.text))await bot.sendMessage(chatId,part);},
  "review:confirmshare":async({bot,chatId,messageId,args})=>{const g=await active(args[0]);if(!g)return "Greeting already handled or unavailable.";await renderScreen(bot,chatId,messageId,panel("Mark as shared?",escapeHtml(name(g))+"\nOnly confirm after you have sent the message in WhatsApp. This does not send it.",[[button("Confirm shared",`review:share:${g._id}`),button("Back",`review:item:${g._id}`)]]));},
  "review:share":ctx=>change(ctx,markGreetingAsShared),
  "review:skip":ctx=>change(ctx,skipGreeting),
  "review:regen":ctx=>change(ctx,regenerateGreeting),
  "review:style":async({bot,chatId,messageId,args})=>{if(!await active(args[0]))return "Greeting already handled.";await renderScreen(bot,chatId,messageId,panel("Greeting style","Select a style to regenerate the draft.",[...styles.map(style=>[button(style[0].toUpperCase()+style.slice(1),`review:applystyle:${args[0]}:${style}`)]),[button("Back",`review:item:${args[0]}`)]]));},
  "review:applystyle":ctx=>styles.includes(ctx.args[1])?change(ctx,id=>regenerateGreeting(id,{style:ctx.args[1]})):"Invalid style.",
  "review:edit":async({bot,chatId,messageId,args})=>{const g=await active(args[0]);if(!g)return "Greeting already handled or unavailable.";setState(chatId,{type:"review.editText",logId:args[0]});await renderScreen(bot,chatId,messageId,panel("Edit greeting",escapeHtml(name(g))+"\n\nSend the replacement text.",[[button("Cancel",`review:item:${g._id}`)]]));}
};
export const reviewStateHandlers={"review.editText":async({bot,chatId,text,state})=>{
  if(!await active(state.logId)){clearState(chatId);return bot.sendMessage(chatId,"Greeting already handled or unavailable.");}
  if(!text.trim()||text.length>3900)return bot.sendMessage(chatId,"Enter a nonempty greeting up to 3,900 characters.");
  await updateGreetingText(state.logId,text);clearState(chatId);await renderScreen(bot,chatId,null,await reviewItemScreen(state.logId));
}};
