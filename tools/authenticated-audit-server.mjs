// Isolated test server only. Never reads MONGO_URI or production credentials.
import crypto from "node:crypto";
import mongoose from "mongoose";
import {createApp} from "../src/app.js";
import {churchDate} from "../src/services/eventService.js";
import Member from "../src/models/Member.js";
import Task from "../src/models/Task.js";
import ChurchEvent from "../src/models/ChurchEvent.js";
import Template from "../src/models/Template.js";
import AuthorizedUser from "../src/models/AuthorizedUser.js";
import {getDefaultPermissions} from "../src/services/userService.js";
import {setSetting} from "../src/models/Settings.js";
import {stopScheduler} from "../src/scheduler/dailyJob.js";

const mongoPort=Number(process.env.AUDIT_MONGO_PORT||27017);
if(!Number.isInteger(mongoPort)||mongoPort<1||mongoPort>65535)throw new Error("Invalid audit Mongo port");
const dbName="spbc_audit_"+crypto.randomBytes(8).toString("hex");
process.env.NODE_ENV="development";
process.env.ADMIN_ID="900000001";
process.env.ADMIN_SECRET=crypto.randomBytes(24).toString("hex");
process.env.BOT_TOKEN="000000000:isolated-audit-token";
process.env.BOT_USERNAME="SPBC_Audit_Test_Bot";
process.env.GEMINI_API_KEY="";
delete process.env.WEBAPP_URL;
for(const k of ["PHOTO_S3_BUCKET","PHOTO_S3_ACCESS_KEY_ID","PHOTO_S3_SECRET_ACCESS_KEY"])delete process.env[k];
await mongoose.connect("mongodb://127.0.0.1:"+mongoPort+"/"+dbName,{serverSelectionTimeoutMS:7000});
await Promise.all([Member,Task,ChurchEvent,Template,AuthorizedUser].map(m=>m.init()));
const today=churchDate();
const [member]=await Member.create([
  {name:"Audit Aaron",gender:"male",familyName:"Household A",birthday:today.dateKey,dob:"1990-"+today.dateKey,role:"Pastor",address:"Synthetic street",adminNotes:"PRIVATE FIXTURE NOTE"},
  {name:"Audit Beth",gender:"female",familyName:"Household A",dob:"1992-06-22",birthday:"06-22",role:"Member"},
  {name:"Audit Archived",gender:"female",status:"archived",isDeleted:true,isActive:false}
]);
const task=await Task.create({title:"Audit service preparation",status:"todo",priority:"high",dueDate:today.iso});
const event=await ChurchEvent.create({title:"Audit worship",category:"worship",startDate:today.iso,startTime:"09:00"});
const template=await Template.create({type:"birthday",category:"formal",content:"A synthetic birthday blessing for {name}."});
await AuthorizedUser.create([
  {telegramId:"900000002",name:"Audit volunteer",role:"volunteer",status:"active",permissions:getDefaultPermissions("volunteer")},
  {telegramId:"900000003",name:"Audit staff",role:"staff",status:"active",permissions:getDefaultPermissions("staff")},
  {telegramId:"900000004",name:"Audit delegated manager",role:"volunteer",status:"active",permissions:{...getDefaultPermissions("volunteer"),canManageUsers:true}}
]);
await setSetting("sendTime","07:00");await setSetting("reminderTime","20:00");
await setSetting("customFields",[{id:"audit_field",label:"Area",type:"text"}]);
const app=createApp({trustProxy:0});
const server=app.listen(0,"127.0.0.1",()=>{
 const initData=(id)=>{
   const params=new URLSearchParams({auth_date:String(Math.floor(Date.now()/1000)),user:JSON.stringify({id:Number(id),first_name:"Synthetic"})});
   const text=[...params.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+"="+v).join("\n");
   const key=crypto.createHmac("sha256","WebAppData").update(process.env.BOT_TOKEN).digest();
   params.set("hash",crypto.createHmac("sha256",key).update(text).digest("hex"));
   return params.toString();
 };
 console.log("AUDIT_READY "+JSON.stringify({url:"http://127.0.0.1:"+server.address().port,passcode:process.env.ADMIN_SECRET,member:String(member._id),task:String(task._id),event:String(event._id),template:String(template._id),volunteer:initData("900000002"),staff:initData("900000003"),manager:initData("900000004")}));
});
const shutdown=async()=>{
 stopScheduler();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
 await mongoose.connection.dropDatabase();await mongoose.disconnect();process.exit(0);
};
process.once("SIGTERM",()=>shutdown());process.once("SIGINT",()=>shutdown());
