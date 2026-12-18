import Task from "../../models/Task.js";
import { createTask, updateTask, toggleTaskPin, getTasksDueTodayOrOverdue, parseQuickAddTask } from "../../services/taskService.js";
import { renderScreen, escapeHtml, dateKeyboard, isIsoDate, pageOf, pager, button, menu, panel, detail, statusLabel } from "../ui.js";
import { setState, getState, clearState } from "../session.js";

const actor = msg => msg?.from?.first_name || "Admin";
const statuses = ["todo", "in_progress", "waiting", "completed"];
export const taskListScreen = async (filter = "open", page = 0) => {
  if (!["open", "due", "completed"].includes(filter)) filter = "open";
  const tasks = filter === "due" ? await getTasksDueTodayOrOverdue() :
    await Task.find({ status: filter === "completed" ? "completed" : { $in: statuses.slice(0, 3) } })
      .sort({ pinned: -1, dueDate: 1, createdAt: -1 });
  const p = pageOf(tasks, page, 6);
  return panel(filter === "due" ? "Due today & overdue" : filter === "completed" ? "Completed tasks" : "Open tasks",
    p.label + "\n\n" + (p.items.map(t => `<b>${escapeHtml(t.title)}</b>\n${escapeHtml([t.pinned && "Pinned", statusLabel(t.status), t.priority && statusLabel(t.priority), t.dueDate && "Due " + t.dueDate].filter(Boolean).join(" · "))}`).join("\n\n") || "No tasks in this view."),
    [[button("Add task", "tasks:add:start")],
      ...p.items.map(t => [button(t.title, `tasks:open:${t._id}`)]),
      ...pager(p.page,p.pages,n=>`tasks:list:${filter}:${n}`),
      [["Open","open"],["Due","due"],["Completed","completed"]].map(([label,key])=>button((key===filter?"• ":"")+label,`tasks:list:${key}:0`)),
      [menu()]]);
};
const taskScreen = t => panel(t.title, [
  detail("Status",statusLabel(t.status)),detail("Priority",statusLabel(t.priority)),detail("Due", [t.dueDate,t.dueTime].filter(Boolean).join(" ") || "No due date"),
  detail("Assigned to",t.assignee || "Unassigned"),t.pinned ? "Pinned" : "",t.tags?.length ? detail("Tags",t.tags.join(", ")) : "",
  t.description ? escapeHtml(t.description) : "", t.subtasks?.length ? detail("Checklist", t.subtasks.filter(s=>s.done).length + "/" + t.subtasks.length) : ""
].filter(Boolean).join("\n"), [
  [button(t.status==="completed"?"Reopen":"Mark complete",`tasks:status:${t._id}:${t.status==="completed"?"todo":"completed"}`),button(t.pinned?"Unpin":"Pin",`tasks:pin:${t._id}`)],
  ...(t.status!=="completed"?[[button("In progress",`tasks:status:${t._id}:in_progress`),button("Waiting",`tasks:status:${t._id}:waiting`)]]:[]),
  [button("Tasks","tasks:list"),menu()]
]);
const open = async ({bot,chatId,messageId,args}) => {
  clearState(chatId);
  const t = await Task.findById(args[0]);
  await renderScreen(bot,chatId,messageId,t ? taskScreen(t) : panel("Task unavailable","It may have been removed.",[[button("Tasks","tasks:list")]]));
};
const save = async (bot, chatId, draft, msg) => {
  const created = await createTask({ ...draft, title: draft.title, status:"todo" }, actor(msg));
  clearState(chatId);
  await renderScreen(bot,chatId,null,taskScreen(created));
};
export const registerTasks = (bot, register) => {
  register("addtask", async (msg, match) => {
    const input = match?.[1]?.trim();
    if (!input) return tasksCallbacks["tasks:add:start"]({bot,chatId:msg.chat.id});
    const parsed = parseQuickAddTask(input);
    if (input.length > 1000 || !parsed.title?.trim() || (parsed.dueDate && !isIsoDate(parsed.dueDate))) return bot.sendMessage(msg.chat.id,"Enter a task title (up to 1,000 characters) and a valid date.");
    await save(bot,msg.chat.id,parsed,msg);
  });
};
export const tasksCallbacks = {
  "tasks:list": async ({bot, chatId, messageId,args}) => { clearState(chatId); await renderScreen(bot,chatId,messageId,await taskListScreen(args[0],args[1])); },
  "tasks:overdue": async ({bot, chatId,messageId,args}) => { clearState(chatId); await renderScreen(bot,chatId,messageId,await taskListScreen("due",args[0])); },
  "tasks:open": open,
  "tasks:done": ctx => tasksCallbacks["tasks:status"]({...ctx,args:[ctx.args[0],"completed"]}),
  "tasks:status": async ctx => {
    if (!statuses.includes(ctx.args[1])) return "Invalid status";
    const t=await Task.findById(ctx.args[0]);
    if (!t) return "Task unavailable";
    if (t.status !== ctx.args[1]) await updateTask(ctx.args[0],{status:ctx.args[1]},actor(ctx.query));
    await open(ctx);
  },
  "tasks:pin": async ctx => { await toggleTaskPin(ctx.args[0],actor(ctx.query)); await open(ctx); },
  "tasks:add:start": async ({bot,chatId,messageId}) => {
    setState(chatId,{type:"tasks.addTitle",draft:{}});
    await renderScreen(bot,chatId,messageId,panel("New task · 1 of 2","Enter a title. You can also include quick-add dates or #tags.",[[button("Cancel","tasks:list")]]));
  },
  "tasks:date": async ({bot,chatId,args,query}) => {
    const state=getState(chatId);
    if(state?.type!=="tasks.addDueDate") return "This form has expired. Open Tasks to start again.";
    return tasksStateHandlers["tasks.addDueDate"]({bot,chatId,text:args[0]==="skip"?"/skip":args[0],state,msg:query});
  }
};
export const tasksStateHandlers = {
  "tasks.addTitle": async ({bot,chatId,text,state,msg}) => {
    if (!text.trim() || text.length>1000) return bot.sendMessage(chatId,"Enter a task title up to 1,000 characters.");
    const parsed=parseQuickAddTask(text);
    if (parsed.dueDate && !isIsoDate(parsed.dueDate)) return bot.sendMessage(chatId,"Enter a valid calendar date.");
    if(parsed.title && (parsed.dueDate || parsed.tags.length || parsed.description)) return save(bot,chatId,parsed,msg);
    setState(chatId,{...state,type:"tasks.addDueDate",draft:{title:text}});
    await renderScreen(bot,chatId,null,panel("New task · 2 of 2",`${escapeHtml(text)}\n\nChoose a due date or type YYYY-MM-DD.`,dateKeyboard("tasks:date",{allowSkip:true}).inline_keyboard.map(row=>row.map(b=>b.callback_data==="home:show"?button("Cancel","tasks:list"):b))));
  },
  "tasks.addDueDate": async ({bot,chatId,text,state,msg}) => {
    if(text!=="/skip" && !isIsoDate(text)) return bot.sendMessage(chatId,"Enter YYYY-MM-DD or /skip for no due date.");
    await save(bot,chatId,{...state.draft,dueDate:text==="/skip"?"":text,priority:"medium"},msg);
  }
};
