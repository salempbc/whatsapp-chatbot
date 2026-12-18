import mongoose from "mongoose";
import Member from "../../models/Member.js";
import ChurchEvent from "../../models/ChurchEvent.js";
import Task from "../../models/Task.js";
import GreetingLog from "../../models/GreetingLog.js";
import { churchDate, getUpcomingEvents } from "../../services/eventService.js";
import { getTaskStats } from "../../services/taskService.js";
import { getSchedulerStatus } from "../../scheduler/dailyJob.js";
import { requirePermission } from "../middleware.js";
import { createRouter } from "../router.js";

const router = createRouter();
export const mayRead = (user, permission) => Boolean(user && (user.role === "superadmin" || user.permissions?.[permission] === true));
const openTask = { status: { $nin: ["completed","cancelled"] }, completed: { $ne: true } };

const addDays = (iso, days) => {
  const date = new Date(iso+"T00:00:00Z");
  date.setUTCDate(date.getUTCDate()+days);
  return date.toISOString().slice(0,10);
};

// Deliberately project lightweight fields; attachments, photos, notes and
// greeting text are not downloaded to populate a desktop dashboard.
export async function workspaceOverview(user, now = new Date()) {
  const {iso:date,dateKey,year}=churchDate(now);
  const result={date, generatedAt:now.toISOString(), membership:null, tasks:null, agenda:null, greetings:null, scheduler:null, unavailable:[]};
  const jobs=[];
  const load=(key,permission,fn)=>{
    if(mayRead(user,permission))jobs.push(Promise.resolve().then(fn).then(value=>{result[key]=value;}).catch(()=>{result.unavailable.push(key);}));
  };
  load("membership","canManageMembers",async()=>{
    const [active,total,families]=await Promise.all([
      Member.countDocuments({isDeleted:{$ne:true},isActive:{$ne:false}}),
      Member.countDocuments({isDeleted:{$ne:true}}),
      Member.distinct("familyName",{isDeleted:{$ne:true},isActive:{$ne:false},familyName:{$nin:[null,""]}})
    ]);
    return {active,total,families:families.length};
  });
  load("tasks","canManageTasks",async()=>{
    const [stats,due,urgent]=await Promise.all([
      getTaskStats(),
      Task.find({...openTask,dueDate:{$ne:"",$lte:date}}).select("title status priority dueDate dueTime assignee pinned").sort({dueDate:1,pinned:-1}).limit(12).lean(),
      Task.find({...openTask,priority:{$in:["urgent","high"]}}).select("title status priority dueDate dueTime assignee pinned").sort({pinned:-1,dueDate:1}).limit(8).lean()
    ]);
    return {stats,due,urgent};
  });
  load("agenda","canManageEvents",async()=>{
    const end=addDays(date,30);
    const filter={startDate:{$gte:date,$lte:end},status:{$in:["scheduled","draft"]}};
    const [total,events]=await Promise.all([ChurchEvent.countDocuments(filter),ChurchEvent.find(filter).select("title startDate startTime isAllDay category venue status").sort({startDate:1,startTime:1}).limit(30).lean()]);
    return {total,events};
  });
  load("greetings","canSendGreetings",async()=>{
    const [upcoming,logs]=await Promise.all([
      getUpcomingEvents(30,{projection:"name spouseName birthday wedding isMarried",now}),
      GreetingLog.find({dateKey,year}).select("memberName spouseName type status").lean()
    ]);
    const upcomingItems=[...upcoming.birthdays.map(b=>({name:b.member.name,date:b.mmdd,type:"birthday",isToday:b.isToday})),...upcoming.weddings.map(w=>({name:w.member.name,spouseName:w.member.spouseName,date:w.mmdd,type:"wedding",isToday:w.isToday}))];
    upcomingItems.sort((a,b)=>Number(a.date<dateKey)-Number(b.date<dateKey)||a.date.localeCompare(b.date)||a.name.localeCompare(b.name));
    return {upcomingCount:upcomingItems.length, upcoming:upcomingItems.slice(0,40),today:upcomingItems.filter(x=>x.isToday).length,
      drafts:logs.length, shared:logs.filter(g=>g.status==="MARKED_AS_SHARED").length, skipped:logs.filter(g=>g.status==="SKIPPED").length,
      pending:logs.filter(g=>!["MARKED_AS_SHARED","SKIPPED"].includes(g.status)).length};
  });
  load("scheduler","canEditSettings",()=>getSchedulerStatus(now));
  await Promise.all(jobs);
  return result;
}
router.get("/workspace/overview",async(req,res)=>res.json(await workspaceOverview(req.user)));

const groups = {
  members:{ model:Member, permission:"canManageMembers", fields:["name","phone","familyName","role"], select:"name role familyName status", title:r=>r.name, subtitle:r=>[r.role||"Member",r.familyName].filter(Boolean).join(" · "), filter:{isDeleted:{$ne:true}} },
  events:{ model:ChurchEvent, permission:"canManageEvents", fields:["title","venue","category"], select:"title startDate startTime category", title:r=>r.title, subtitle:r=>[r.startDate,r.startTime,r.category].filter(Boolean).join(" · "), filter:{status:{$ne:"cancelled"}} },
  tasks:{ model:Task, permission:"canManageTasks", fields:["title","assignee","tags"], select:"title dueDate priority status", title:r=>r.title, subtitle:r=>[r.status,r.dueDate,r.priority].filter(Boolean).join(" · "), filter:{} }
};
const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
export async function searchWorkspace(user, query) {
  if (typeof query!=="string" || query.trim().length<2 || query.length>80) return [];
  const regex=new RegExp(escapeRegex(query.trim()),"i");
  const results=await Promise.all(Object.entries(groups).filter(([,g])=>mayRead(user,g.permission)).map(async([kind,g])=>{
    const docs=await g.model.find({...g.filter,$or:g.fields.map(field=>({[field]:regex}))}).select(g.select).sort({[g.fields[0]]:1,_id:1}).limit(6).lean();
    return docs.map(r=>({kind,id:String(r._id),title:g.title(r),subtitle:g.subtitle(r)}));
  }));
  return results.flat();
}
router.get("/workspace/search",async(req,res)=>{
  const q=req.query.q;
  if(typeof q!=="string"||q.length>80)return res.status(400).json({error:"Search must be up to 80 characters."});
  res.json({results:await searchWorkspace(req.user,q)});
});
router.get("/workspace/record/:kind/:id",async(req,res,next)=>{
  const group=Object.hasOwn(groups,req.params.kind)?groups[req.params.kind]:null;
  if(!group||!mongoose.isValidObjectId(req.params.id))return res.status(404).json({error:"Record unavailable."});
  return requirePermission(group.permission)(req,res,async()=>{
    try{
      const query=group.model.findOne({_id:req.params.id,...group.filter});
      if(req.params.kind==="tasks")query.select("-attachments -history");
      const record=await query.lean();
      if(!record)return res.status(404).json({error:"Record unavailable."});
      res.json(record);
    }catch(err){next(err);}
  });
});
export default router;
