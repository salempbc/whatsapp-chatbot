import test from "node:test";
import assert from "node:assert/strict";
import { COMMANDS, menuCommands, parseCommand } from "../src/bot/commands.js";
import { registerRouter } from "../src/bot/router.js";
import { getState, setState, clearState } from "../src/bot/session.js";
import { dateKeyboard, isIsoDate } from "../src/bot/ui.js";
import { homeScreen, helpScreen, toolsScreen } from "../src/bot/handlers/home.js";
import Task from "../src/models/Task.js";
import ChurchEvent from "../src/models/ChurchEvent.js";
import AuditLog from "../src/models/AuditLog.js";
import Member from "../src/models/Member.js";

const admin = { role: "superadmin", permissions: {} };
const volunteer = { role: "volunteer", permissions: { canSendGreetings: true } };
const rows = screen => screen.keyboard.flat();
const fixture = (user = admin) => {
  const listeners = new Map(), sent = [], edits = [], answers = [];
  const bot = {
    on(name, fn) { assert.ok(!listeners.has(name), "only one router per event"); listeners.set(name, fn); },
    async sendMessage(chatId, text, opts) { sent.push({ chatId, text, opts }); },
    async editMessageText(text, opts) { edits.push({ text, opts }); },
    async answerCallbackQuery(id, opts) { answers.push({ id, opts }); }
  };
  let lookups = 0;
  registerRouter(bot, { lookupUser: async () => { lookups++; return user; }, getBotUsername: () => "SPBC_TestBot" });
  const id = 123;
  clearState(id);
  const msg = (text, type = "private") => listeners.get("message")({ text, chat: { id, type }, from: { id, first_name: "Test user" } });
  const tap = data => listeners.get("callback_query")({ id: "query", data, message: { chat: { id, type: "private" }, message_id: 1 }, from: { id, first_name: "Test user" } });
  return { id, msg, tap, sent, edits, answers, lookups: () => lookups };
};
const query = values => ({ sort() { return this; }, limit() { return this; }, skip() { return this; }, then(resolve) { return Promise.resolve(values).then(resolve); } });

test("Telegram menu advertises ten unique primary commands, while existing aliases remain valid", () => {
  const menu = menuCommands();
  assert.equal(menu.length, 10);
  assert.equal(new Set(menu.map(c => c.command)).size, menu.length);
  for (const {command, description} of menu) {
    assert.match(command, /^[a-z0-9_]{1,32}$/);
    assert.ok(description.length && description.length <= 256);
    assert.ok(COMMANDS[command]);
  }
  for (const [alias, expected] of Object.entries({ menu:"menu", admin:"menu", dashboard:"menu", stats:"reports", verses:"listverses", memorials:"listmemorials" })) {
    assert.equal(parseCommand("/" + alias).name, expected);
  }
  assert.equal(parseCommand("/tasks overdue").name, "overdue");
  assert.equal(parseCommand("/events add").name, "addevent");
  assert.equal(parseCommand("/reports quality").name, "dataquality");
  assert.equal(parseCommand("/tasks add Prepare  /help notes").args[1], "Prepare  /help notes");
  assert.equal(parseCommand("/bible யோவான் 3:16").args[1], "யோவான் 3:16");
  assert.equal(parseCommand("/start invite_secret").args[1], "invite_secret");
  assert.equal(parseCommand("/addverse").invalid, true);
  assert.equal(parseCommand("/events nonsense").invalid, true);
  assert.equal(parseCommand("/skip extra").invalid, true);
  assert.equal(parseCommand("/tasksomething").unknown, true);
  assert.equal(parseCommand("Please /backup"), null);
  assert.equal(parseCommand("/tasks@OtherBot", "SPBC_TestBot").ignored, true);
  assert.equal(parseCommand("/tasks@spbc_testbot", "SPBC_TestBot").name, "tasks");
});

test("Home and generated help expose only modules allowed for a role", () => {
  const buttons = rows(homeScreen(volunteer)).map(b => b.callback_data);
  assert.ok(buttons.includes("review:summary"));
  assert.ok(!buttons.includes("members:list:0:active"));
  assert.ok(!buttons.includes("tasks:list"));
  assert.ok(!rows(toolsScreen(volunteer)).some(b => b.callback_data === "export:run"));
  assert.ok(!helpScreen("system", volunteer).text.includes("/backup"));
  assert.ok(helpScreen("system", admin).text.includes("Check encrypted backup status"));
  assert.ok(!helpScreen("members", volunteer).text.includes("/delmemorial"));
});

test("A command only fires once; unknown, malformed or foreign-bot commands do not discard a draft", async () => {
  const bot = fixture();
  await bot.msg("/tasks add");
  assert.equal(bot.sent.length, 1);
  assert.equal(getState(bot.id).type, "tasks.addTitle");
  const draft = getState(bot.id);
  await bot.msg("/taskss");
  await bot.msg("/events invalid");
  await bot.msg("/skip"); // not a skippable step
  await bot.msg("/events@OtherBot");
  assert.equal(getState(bot.id), draft);
  assert.equal(bot.sent.length, 4);
  await bot.msg("/cancel");
  assert.equal(getState(bot.id), null);
  assert.match(bot.sent.at(-1).text, /Action cancelled/);
  await bot.msg("hello /backup");
  await bot.msg("/start", "group");
  assert.equal(bot.sent.length, 5);
  await bot.msg("/menu");
  assert.match(bot.sent.at(-1).text, /Salem Primitive Baptist Church/);
});

test("Unauthorized slash commands, callback actions and wizard responses fail closed", async () => {
  const v = fixture(volunteer);
  setState(v.id, { type: "tasks.addTitle", draft: {} });
  await v.msg("/tasks add");
  await v.msg("/addtask");
  await v.msg("/stats");
  await v.tap("tasks:add:start");
  assert.equal(v.sent.length, 3);
  assert.match(v.answers.at(-1).opts.text, /Unauthorized/);
  assert.equal(getState(v.id).type, "tasks.addTitle");
  await v.msg("a title");
  assert.equal(getState(v.id).type, "tasks.addTitle");
  const guest = fixture(null);
  await guest.msg("/backup");
  await guest.msg("/start");
  assert.equal(guest.sent.length, 1);
  assert.equal(guest.sent[0].opts.reply_markup.inline_keyboard[0][0].callback_data, "auth:request");
  await guest.msg("/start", "group");
  assert.equal(guest.sent.length, 1);
});

test("Task wizard /skip and inline skip both create once with no due date", async t => {
  const created = [];
  t.mock.method(Task, "create", async data => { created.push(data); return { ...data, _id: "fixture", toObject: () => data }; });
  t.mock.method(Task, "find", () => query([]));
  t.mock.method(AuditLog, "create", async () => ({}));
  const bot = fixture();
  await bot.msg("/tasks add");
  await bot.msg("Prepare service");
  assert.equal(getState(bot.id).type, "tasks.addDueDate");
  await bot.msg("/skip");
  assert.equal(created.length, 1);
  assert.equal(created[0].dueDate, "");
  assert.equal(getState(bot.id), null);
  await bot.msg("/addtask");
  await bot.msg("Check sound system");
  await bot.tap("tasks:date:skip");
  assert.equal(created.length, 2);
  assert.equal(created[1].dueDate, "");
  assert.equal(getState(bot.id), null);
  await bot.tap("tasks:date:skip");
  assert.equal(created.length, 2);
});

test("Event wizard rejects invalid dates and times, /skip chooses the default time", async t => {
  const created = [];
  t.mock.method(ChurchEvent, "create", async data => { created.push(data); return { ...data, _id: "fixture", toObject: () => data }; });
  t.mock.method(ChurchEvent, "find", () => query([]));
  t.mock.method(AuditLog, "create", async () => ({}));
  const bot = fixture();
  await bot.msg("/events add");
  await bot.msg("Church event");
  await bot.msg("2026-02-30");
  assert.equal(getState(bot.id).type, "events.addDate");
  await bot.tap("events:date:2026-12-20");
  assert.equal(getState(bot.id).type, "events.addTime");
  await bot.msg("27:99");
  assert.equal(created.length, 0);
  await bot.msg("/skip");
  assert.equal(created.length, 1);
  assert.equal(created[0].startTime, "09:30");
  assert.equal(getState(bot.id), null);
});

test("Directory search uses the same safe bounded query from slash or button", async t => {
  const queries = [];
  t.mock.method(Member, "find", value => { queries.push(value); return query([{ _id: "fixture", name: "Example", phone: "123" }]); });
  const bot = fixture();
  await bot.msg("/members <Test>");
  await bot.msg("/find <Test>");
  await bot.tap("members:search");
  await bot.msg("<Test>");
  assert.equal(queries.length, 3);
  assert.deepEqual(queries[0], queries[1]);
  assert.deepEqual(queries[1], queries[2]);
  assert.match(bot.sent.at(-1).text, /&lt;Test&gt;/);
  assert.equal(getState(bot.id), null);
});

test("Date options follow IST at the UTC date boundary; only calendar-valid dates are accepted", () => {
  const keyboard = dateKeyboard("tasks:date", { allowSkip: true, now: new Date("2026-12-18T19:00:00Z") }).inline_keyboard;
  assert.equal(keyboard[0][0].callback_data, "tasks:date:2026-12-19");
  assert.equal(keyboard[0][1].callback_data, "tasks:date:2026-12-20");
  assert.ok(keyboard.flat().some(b => b.callback_data === "tasks:date:skip"));
  assert.equal(isIsoDate("2026-02-30"), false);
  assert.equal(isIsoDate("2024-02-29"), true);
});

test("Concurrent date taps create only one task", async t => {
  const created=[];
  t.mock.method(Task,"create",async data=>{created.push(data);await new Promise(r=>setTimeout(r,25));return {...data,_id:"fixture",toObject:()=>data};});
  t.mock.method(AuditLog,"create",async()=>({}));
  const bot=fixture();
  await bot.msg("/tasks add");await bot.msg("Prepare agenda");
  await Promise.all([bot.tap("tasks:date:skip"),bot.tap("tasks:date:skip")]);
  assert.equal(created.length,1);
  assert.equal(getState(bot.id),null);
});

test("Family list uses short IDs rather than Tamil names as callback payloads", async t=>{
  const name="குடும்பம் ".repeat(25);
  const id="507f1f77bcf86cd799439011";
  t.mock.method(Member,"find",()=>query([{_id:id,name:"Example",familyName:name}]));
  const bot=fixture();await bot.tap("members:family");
  const keyboard=bot.edits.at(-1).opts.reply_markup.inline_keyboard.flat();
  assert.ok(keyboard.some(b=>b.callback_data==="members:familyid:"+id+":0"));
  assert.ok(keyboard.every(b=>Buffer.byteLength(b.callback_data||"")<=64));
});

test("Member /clear removes optional text without permitting name deletion", async t=>{
  const member={_id:"fixture",name:"Example",role:"Pastor",isPastor:true,save:async()=>{}};
  t.mock.method(Member,"findById",async()=>member);
  const bot=fixture();
  setState(bot.id,{type:"members.editField",id:"fixture",field:"role"});
  await bot.msg("/clear");
  assert.equal(member.role,"");assert.equal(member.isPastor,false);assert.equal(getState(bot.id),null);
  setState(bot.id,{type:"members.editField",id:"fixture",field:"name"});
  await bot.msg("/clear");
  assert.equal(member.name,"Example");assert.equal(getState(bot.id).field,"name");
  clearState(bot.id);
});

test("Bible button opens a real lookup form and renders escaped Tamil scripture",async t=>{
  const {default:Bible}=await import("../src/models/Bible.js");
  t.mock.method(Bible,"find",()=>query([{verse:16,bookName:"யோவான்",text:"உலகம் & அன்பு"}]));
  const bot=fixture(volunteer);
  await bot.tap("bible:lookup");
  assert.equal(getState(bot.id).type,"bible.lookup");
  await bot.msg("John 3:16");
  assert.match(bot.sent.at(-1).text,/உலகம் &amp; அன்பு/);
  assert.equal(getState(bot.id),null);
});

test("Shared screen utility keeps Unicode intact, clamps pages and omits denied or oversize actions",async()=>{
  const {messageParts,pageOf,normalizeKeyboard,withScreenContext}=await import("../src/bot/ui.js");
  const text="தமிழ் 🙏 ".repeat(1100);
  const chunks=messageParts(text);
  assert.equal(chunks.join(""),text);
  assert.ok(chunks.every(part=>part.length<=3900));
  assert.deepEqual(pageOf([1,2,3],999,2).items,[3]);
  const keyboard=withScreenContext(route=>route==="home:show",()=>normalizeKeyboard([[
    {text:"Menu",callback_data:"home:show"},{text:"Family",callback_data:"தமிழ்".repeat(12)},{text:"Admin",callback_data:"users:list"}
  ]]));
  assert.deepEqual(keyboard,[[{text:"Menu",callback_data:"home:show"}]]);
});

test("Spouse selection uses a callback payload within Telegram's byte limit",async t=>{
  const id="507f1f77bcf86cd799439011",other="507f1f77bcf86cd799439012";
  t.mock.method(Member,"findById",async()=>({_id:id,name:"Example",gender:"male"}));
  t.mock.method(Member,"find",()=>query([{_id:other,name:"Example two"}]));
  const bot=fixture();
  await bot.tap("members:link:"+id);
  const keys=bot.edits.at(-1).opts.reply_markup.inline_keyboard.flat().map(b=>b.callback_data);
  assert.ok(keys.includes("members:pair:"+id+":"+other));
  assert.ok(keys.every(k=>Buffer.byteLength(k)<=64));
});
