import Member from "../models/Member.js";
import GreetingLog from "../models/GreetingLog.js";
import { sendMemberPhoto } from "./photoStorage.js";
import { runScheduledOnce } from "./jobLeaseService.js";
import { messageParts } from "../bot/ui.js";

export const greetingPortraitFilter = id => ({_id:id,isDeleted:{$ne:true},isActive:{$ne:false},photoForGreetings:{$ne:false}});
export const portraitCaption = log => {
  const text=String(log.text||"").trim();
  return text.length<=1000 ? text || String(log.memberName||"Celebration") : [log.memberName,log.type==="wedding"?"Wedding anniversary":"Birthday"].filter(Boolean).join(" · ").slice(0,1000);
};
export async function sendGreetingPortrait(bot,chatId,log,{memberLookup=id=>Member.findOne(greetingPortraitFilter(id)),sender=sendMemberPhoto}={}){
  const member=await memberLookup(log.memberId);
  if(!member?.photo || member.photoForGreetings===false || member.isDeleted || member.isActive===false)return false;
  const caption=portraitCaption(log);
  await sender(bot,chatId,member.photo,caption);
  if(String(log.text||"").trim().length>1000)for(const part of messageParts(log.text))await bot.sendMessage(chatId,part);
  return true;
}
export async function sendMorningPortraits(bot,adminId,logs,{claim=runScheduledOnce,send=sendGreetingPortrait,update=(id,patch)=>GreetingLog.updateOne({_id:id},patch)}={}){
  // Scheduled greetings must never fall back to CHAT_ID or a group.
  if(!adminId||String(adminId)!==String(process.env.ADMIN_ID)||!/^\d+$/.test(String(adminId)))throw new Error("Private Telegram administrator destination required.");
  for(const log of logs){
    if(["SKIPPED","MARKED_AS_SHARED"].includes(log.status))continue;
    try{
      await claim("portrait:"+String(log._id),async()=>{
        const sent=await send(bot,adminId,log);
        if(sent)await update(log._id,{$set:{portraitSentAt:new Date()},$unset:{portraitError:""}});
        return sent;
      });
    }catch{
      // Don't lose the morning text summary because a portrait failed. The
      // administrator can request the current photo again in the review screen.
      await update(log._id,{$set:{portraitError:"Portrait delivery failed. Request photo manually."}}).catch(()=>{});
      console.warn("Private portrait delivery failed; greeting text remains available.");
    }
  }
}
