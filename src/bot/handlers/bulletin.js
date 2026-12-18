import { generateWeeklyBulletin } from "../../services/bulletinService.js";
import { renderScreen,messageParts,button,menu } from "../ui.js";
export const bulletinScreen=async()=>{
  const {htmlText,whatsappUrl,rawWhatsAppText}=await generateWeeklyBulletin();
  return {text:htmlText,rawWhatsAppText,keyboard:[
    [...(whatsappUrl.length<3000?[{text:"Open WhatsApp",url:whatsappUrl}]:[]),button("Copy text","bulletin:raw")],
    [button("Refresh","bulletin:refresh"),menu()]
  ]};
};
// Copy the exact last preview, rather than generating a different bulletin.
const cached=new Map();
const show=async({bot,chatId,messageId})=>{
  const screen=await bulletinScreen();
  if(cached.size>=100&&!cached.has(chatId))cached.delete(cached.keys().next().value);
  cached.set(chatId,{text:screen.rawWhatsAppText,expires:Date.now()+30*60*1000});
  await renderScreen(bot,chatId,messageId,screen);
};
export const bulletinCallbacks={
  "bulletin:show":show,"bulletin:refresh":show,
  "bulletin:raw":async({bot,chatId,messageId})=>{
    const item=cached.get(chatId);
    if(!item||item.expires<Date.now()){await show({bot,chatId,messageId});return "Preview refreshed. Tap Copy text again.";}
    for(const part of messageParts(item.text))await bot.sendMessage(chatId,part);
  }
};
