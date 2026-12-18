import Template from "../../models/Template.js";
import { renderScreen,panel,button,menu,pageOf,pager,escapeHtml,statusLabel,detail } from "../ui.js";
import { setState,clearState } from "../session.js";
const types=["birthday","wedding"],categories=["formal","poetic","short"];
const valid=(type,category)=>types.includes(type)&&categories.includes(category);
const root=()=>panel("Greeting templates","Choose a celebration.",[types.map(type=>button(statusLabel(type),"templates:type:"+type)),[menu()]]);
const list=async(type,category,page=0)=>{
  if(!valid(type,category))return root();
  const p=pageOf(await Template.find({type,category}).sort({_id:1}),page,6);
  return panel(statusLabel(type)+" · "+statusLabel(category),p.label+(p.total?"":"\n\nNo templates yet."),[[button("Add template",`templates:add:${type}:${category}`)],...p.items.map(t=>[button(t.content,`templates:view:${t._id}`)]),...pager(p.page,p.pages,n=>`templates:list:${type}:${category}:${n}`),categories.map(c=>button((c===category?"• ":"")+statusLabel(c),`templates:list:${type}:${c}`)),[button("Celebrations","templates:show"),menu()]]);
};
const view=t=>panel(statusLabel(t.type)+" · "+statusLabel(t.category),escapeHtml(t.content)+"\n\n"+detail("Times used",t.usageCount||0),[[button("Edit",`templates:edit:${t._id}`),button("Delete",`templates:delconfirm:${t._id}`)],[button("Templates",`templates:list:${t.type}:${t.category}`),menu()]]);
export const templatesCallbacks={
  "templates:show":async({bot,chatId,messageId})=>{clearState(chatId);await renderScreen(bot,chatId,messageId,root());},
  "templates:type":async({bot,chatId,messageId,args})=>{clearState(chatId);await renderScreen(bot,chatId,messageId,await list(args[0],"formal"));},
  "templates:list":async({bot,chatId,messageId,args})=>{clearState(chatId);await renderScreen(bot,chatId,messageId,await list(...args));},
  "templates:view":async({bot,chatId,messageId,args})=>{clearState(chatId);const t=await Template.findById(args[0]);await renderScreen(bot,chatId,messageId,t?view(t):root());},
  "templates:add":async({bot,chatId,messageId,args})=>{const [type,category]=args;if(!valid(type,category))return "Invalid category.";setState(chatId,{type:"templates.add",tplType:type,category});await renderScreen(bot,chatId,messageId,panel("New template","Send the template text. Use <code>{name}</code> and <code>{designation}</code> where needed.",[[button("Cancel",`templates:list:${type}:${category}`)]]));},
  "templates:edit":async({bot,chatId,messageId,args})=>{const t=await Template.findById(args[0]);if(!t)return "Template unavailable.";setState(chatId,{type:"templates.edit",id:args[0]});await renderScreen(bot,chatId,messageId,panel("Edit template","Send the replacement text.",[[button("Cancel",`templates:view:${args[0]}`)]]));},
  "templates:delconfirm":async({bot,chatId,messageId,args})=>{const t=await Template.findById(args[0]);if(!t)return "Template unavailable.";await renderScreen(bot,chatId,messageId,panel("Delete template?",escapeHtml(t.content),[[button("Delete",`templates:delyes:${t._id}`),button("Keep",`templates:view:${t._id}`)]]));},
  "templates:delyes":async({bot,chatId,messageId,args})=>{const t=await Template.findById(args[0]);if(!t)return "Template unavailable.";await Template.deleteOne({_id:t._id});await renderScreen(bot,chatId,messageId,await list(t.type,t.category));}
};
const validText=text=>text.trim()&&text.length<=3900;
export const templatesStateHandlers={
  "templates.add":async({bot,chatId,text,state})=>{if(!validText(text))return bot.sendMessage(chatId,"Enter template text up to 3,900 characters.");const t=await Template.create({type:state.tplType,category:state.category,content:text});clearState(chatId);await renderScreen(bot,chatId,null,view(t));},
  "templates.edit":async({bot,chatId,text,state})=>{if(!validText(text))return bot.sendMessage(chatId,"Enter template text up to 3,900 characters.");const t=await Template.findByIdAndUpdate(state.id,{content:text},{new:true});clearState(chatId);await renderScreen(bot,chatId,null,t?view(t):root());}
};
