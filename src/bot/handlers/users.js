import { renderScreen,panel,button,menu,pageOf,pager,detail,statusLabel,escapeHtml } from "../ui.js";
import { getAllUsers,getUserByTelegramId,requestAccess,approveUser,rejectUser,revokeUser,createInviteToken,getDefaultPermissions } from "../../services/userService.js";
import { canUse } from "../commands.js";
const roles=["volunteer","staff","pastor","admin"];
const allowedRole=(actor,role)=>roles.includes(role)&&Object.entries(getDefaultPermissions(role)).every(([key,value])=>!value||canUse(actor,key));
const protectedUser=u=>!u||u.role==="superadmin"||String(u.telegramId)===String(process.env.ADMIN_ID)||String(u.telegramId).startsWith("pending_invite_");
const chooseRole=(prefix,actor)=>roles.filter(r=>allowedRole(actor,r)).map(r=>[button(statusLabel(r),prefix+":"+r)]);
export const usersScreen=async(filter="pending",page=0)=>{
  if(!["pending","active","revoked"].includes(filter))filter="pending";
  const users=(await getAllUsers()).filter(u=>!protectedUser(u));
  const p=pageOf(users.filter(u=>u.status===filter),page,8);
  const pending=users.filter(u=>u.status==="pending").length;
  return panel("Church access",`${pending} pending request(s) · ${users.filter(u=>u.status==="active").length} active\n${statusLabel(filter)} · ${p.label}\n\n`+(p.items.map(u=>`<b>${escapeHtml(u.name||u.telegramId)}</b>\n${escapeHtml(u.username?"@"+u.username:"No username")}${filter==="active"?" · "+statusLabel(u.role):""}`).join("\n\n")||"No users in this view."),
    [[button("Create invitation","users:invite")],...p.items.map(u=>[button(u.name||u.telegramId,`users:open:${u.telegramId}`)]),...pager(p.page,p.pages,n=>`users:list:${filter}:${n}`),["pending","active","revoked"].map(f=>button((f===filter?"• ":"")+statusLabel(f),`users:list:${f}:0`)),[menu()]]);
};
export const inviteScreen=async(bot,role,actor)=>{
  let username=process.env.BOT_USERNAME;
  if(!username)username=(await bot.getMe()).username;
  if(!username||!allowedRole(actor,role))throw new Error("Invitation role or bot username unavailable");
  const {inviteUrl,expiresAt}=await createInviteToken({role,createdBy:actor?.name||"Church administrator",hoursValid:72,botUsername:username});
  return panel("Invitation created",detail("Role",statusLabel(role))+"\n"+detail("Expires",new Date(expiresAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"}))+" IST\n\nShare privately with the intended recipient. The link grants access once.\n\n<code>"+escapeHtml(inviteUrl)+"</code>",[[{text:"Share via WhatsApp",url:"https://api.whatsapp.com/send?text="+encodeURIComponent("Your Salem PBC church access invitation: "+inviteUrl)}],[button("Access list","users:list"),menu()]]);
};
const accessCard=(u,actor)=>panel(u.name||u.telegramId,[detail("Status",statusLabel(u.status)),detail("Role",u.status==="pending"?"Not assigned":statusLabel(u.role)),detail("Telegram",u.username?"@"+u.username:u.telegramId),u.addedBy?detail("Added by",u.addedBy):""].filter(Boolean).join("\n"),[
  ...(u.status==="pending"?[...chooseRole("auth:approve:"+u.telegramId,actor),[button("Reject request","auth:reject:"+u.telegramId)]]:[]),
  ...(u.status==="active"&&allowedRole(actor,u.role)?[[button("Revoke access","users:confirmrevoke:"+u.telegramId)]]:[]),
  [button("Access list","users:list:"+u.status),menu()]
]);
export const usersCallbacks={
  "auth:request":async({bot,chatId,messageId,query})=>{
    const from=query.from||{},telegramId=from.id;
    if(!telegramId)return "Unable to identify account.";
    const previous=await getUserByTelegramId(telegramId);
    const name=[from.first_name,from.last_name].filter(Boolean).join(" ")||from.username||"Church member";
    if(previous?.status==="active")return renderScreen(bot,chatId,messageId,panel("Access already active","Type /menu to open the workspace."));
    if(previous?.status!=="pending"){
      await requestAccess({telegramId,name,username:from.username||""});
      if(process.env.ADMIN_ID)await bot.sendMessage(process.env.ADMIN_ID,"<b>Church access request</b>\n\n"+detail("Name",name)+"\n"+detail("Username",from.username?"@"+from.username:"None"),{parse_mode:"HTML",reply_markup:{inline_keyboard:[[button("Review request","users:open:"+telegramId)]]}}).catch(()=>{});
    }
    await renderScreen(bot,chatId,messageId,panel("Request pending","Your request is recorded. The church administrator can review it in the access list."));
  },
  "users:list":async({bot,chatId,messageId,args})=>renderScreen(bot,chatId,messageId,await usersScreen(args[0],args[1])),
  "users:open":async({bot,chatId,messageId,args,user})=>{const target=await getUserByTelegramId(args[0]);if(protectedUser(target))return "Account unavailable.";await renderScreen(bot,chatId,messageId,accessCard(target,user));},
  "users:invite":async({bot,chatId,messageId,user})=>renderScreen(bot,chatId,messageId,panel("Create invitation","Choose the recipient's role. The invitation expires after 72 hours.",[...chooseRole("users:createinvite",user),[button("Cancel","users:list")]])),
  "users:createinvite":async({bot,chatId,messageId,args,user})=>{if(!allowedRole(user,args[0]))return "Role unavailable.";await renderScreen(bot,chatId,messageId,await inviteScreen(bot,args[0],user));},
  "auth:approve":async({bot,chatId,messageId,args,user,query})=>{
    const [id,role]=args,target=await getUserByTelegramId(id);
    if(protectedUser(target)||target.status!=="pending"||!allowedRole(user,role))return "Request no longer available or role not permitted.";
    const approved=await approveUser({telegramId:id,role,approvedBy:query?.from?.first_name||"Admin"});
    await renderScreen(bot,chatId,messageId,panel("Access approved",detail("Name",approved.name)+"\n"+detail("Role",statusLabel(approved.role)),[[button("Access list","users:list")]]));
    await bot.sendMessage(id,"Your Salem PBC access is approved. Role: "+statusLabel(approved.role)+". Type /start to open the menu.").catch(()=>{});
  },
  "auth:reject":async({bot,chatId,messageId,args})=>{
    const target=await getUserByTelegramId(args[0]);if(protectedUser(target)||target.status!=="pending")return "Request unavailable.";
    await rejectUser(args[0]);await renderScreen(bot,chatId,messageId,panel("Request rejected",escapeHtml(target.name),[[button("Access list","users:list")]]));
    await bot.sendMessage(args[0],"Your church access request was not approved. Please contact the church administrator.").catch(()=>{});
  },
  "users:confirmrevoke":async({bot,chatId,messageId,args,user})=>{
    const target=await getUserByTelegramId(args[0]);if(protectedUser(target)||target.status!=="active"||!allowedRole(user,target.role))return "Account unavailable.";
    await renderScreen(bot,chatId,messageId,panel("Revoke access?",escapeHtml(target.name)+" will lose access to the bot and web workspace.",[[button("Revoke","users:revoke:"+args[0]),button("Keep access","users:open:"+args[0])]]));
  },
  "users:revoke":async({bot,chatId,messageId,args,user})=>{
    const target=await getUserByTelegramId(args[0]);if(protectedUser(target)||target.status!=="active"||!allowedRole(user,target.role))return "Account unavailable.";
    await revokeUser(args[0]);await renderScreen(bot,chatId,messageId,panel("Access revoked",escapeHtml(target.name),[[button("Access list","users:list:active")]]));
  }
};
