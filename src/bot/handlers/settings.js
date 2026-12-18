import { getSetting,setSetting } from "../../models/Settings.js";
import { restartScheduler,triggerNow } from "../../scheduler/dailyJob.js";
import { renderScreen,panel,button,menu,detail } from "../ui.js";
import { setState,clearState } from "../session.js";
const settingsScreen=async()=>panel("Notification settings",[
  detail("Morning review",(await getSetting("sendTime","06:00"))+" IST"),
  detail("Day-before reminder",(await getSetting("reminderTime","20:00"))+" IST"),
  "WhatsApp sharing is manual."
].join("\n"),[[button("Morning time","settings:edittime:sendTime"),button("Reminder time","settings:edittime:reminderTime")],[button("Test admin notification","settings:ping"),button("Run daily scan","settings:testconfirm")],[menu()]]);
export const settingsCallbacks={
  "settings:show":async({bot,chatId,messageId})=>{clearState(chatId);await renderScreen(bot,chatId,messageId,await settingsScreen());},
  "settings:ping":async({bot,chatId,messageId})=>{
    let result="No admin destination configured.";
    if(process.env.ADMIN_ID){try{await bot.sendMessage(process.env.ADMIN_ID,"SPBC notification test.");result="Telegram accepted the test notification.";}catch{result="The test notification could not be sent.";}}
    await renderScreen(bot,chatId,messageId,panel("Notification test",result,[[button("Settings","settings:show")]]));
  },
  "settings:edittime":async({bot,chatId,messageId,args})=>{
    const key=args[0]==="reminderTime"?"reminderTime":"sendTime";
    setState(chatId,{type:"settings.editTime",messageId,key});
    await renderScreen(bot,chatId,messageId,panel(key==="sendTime"?"Morning review time":"Day-before reminder time","Enter HH:MM in Indian Standard Time (24-hour).",[[button("Cancel","settings:show")]]));
  },
  "settings:testconfirm":async({bot,chatId,messageId})=>renderScreen(bot,chatId,messageId,panel("Run daily scan?","This prepares today's drafts and may send an admin notification. It does not send WhatsApp greetings.",[[button("Run scan","settings:testsend"),button("Cancel","settings:show")]])),
  "settings:testsend":async({bot,chatId,messageId})=>{
    let result;try{const count=await triggerNow();result="Scan finished · "+count+" celebrations.";}catch(e){result=e.status===409?"Today's job already ran. Open Greetings to review or refresh drafts.":"Scan could not complete. Check the scheduler logs.";}
    await renderScreen(bot,chatId,messageId,panel("Daily scan",result,[[button("Greetings","review:summary"),button("Settings","settings:show")]]));
  }
};
export const settingsStateHandlers={"settings.editTime":async({bot,chatId,text,state})=>{
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(text))return bot.sendMessage(chatId,"Enter a valid 24-hour time, e.g. 06:00.");
  await setSetting(state.key==="reminderTime"?"reminderTime":"sendTime",text);await restartScheduler();clearState(chatId);
  await renderScreen(bot,chatId,null,await settingsScreen());
}};
