import { renderScreen, escapeHtml, isIsoDate, button, menu, panel, detail } from "../ui.js";
import { setState,clearState } from "../session.js";
import Memorial from "../../models/Memorial.js";

export const buildMemorialsPage = async (page = 1) => {
  const PAGE_SIZE = 5;
  const total = await Memorial.countDocuments();
  const totalPages = Math.ceil(total / PAGE_SIZE) || 1;
  const currentPage = Math.max(1, Math.min(page, totalPages));
  const memorials = await Memorial.find()
    .sort({ date: 1 })
    .skip((currentPage - 1) * PAGE_SIZE)
    .limit(PAGE_SIZE);

  let text = "<b>Memorials</b>\n";
  text += `Page ${currentPage} of ${totalPages} · ${total} records\n\n`;

  if (!memorials.length) {
    text += "No memorial dates recorded."
  } else {
    memorials.forEach((m) => {
      text += `<b>${escapeHtml(m.date)}</b> — ${escapeHtml(m.name)}`;
      if (m.relation) text += ` (${escapeHtml(m.relation)})`;
      text += `\n<code>${m._id}</code>\n\n`;
    });
  }

  const keyboard = [];
  if (totalPages > 1) {
    const navRow = [];
    if (currentPage > 1) {
      navRow.push({ text: "‹ Previous", callback_data: `memorial:page:${currentPage - 1}` });
    }

    if (currentPage < totalPages) {
      navRow.push({ text: "Next ›", callback_data: `memorial:page:${currentPage + 1}` });
    }
    keyboard.push(navRow);
  }

  keyboard.unshift([button("Add memorial","memorial:add")]);
  keyboard.push(...memorials.map(m=>[button(m.name,`memorial:open:${m._id}`)]));
  keyboard.push([{ text: "Tools", callback_data: "home:tools" }]);
  return { text, keyboard };
};

export const memorialCallbacks = {
  "memorial:add":async({bot,chatId,messageId})=>{
    setState(chatId,{type:"memorial.add"});
    await renderScreen(bot,chatId,messageId,panel("New memorial","Enter MM-DD followed by the name and an optional note.\nExample: 04-21 John, father of Mary.",[[button("Cancel","memorial:page:1")]]));
  },
  "memorial:open":async({bot,chatId,messageId,args})=>{
    const m=await Memorial.findById(args[0]);if(!m)return "Memorial unavailable.";
    await renderScreen(bot,chatId,messageId,panel(m.name,detail("Date",m.date)+(m.relation?"\n"+detail("Note",m.relation):""),[[button("Delete",`memorial:confirmdelete:${m._id}`)],[button("Memorials","memorial:page:1"),menu()]]));
  },
  "memorial:confirmdelete":async({bot,chatId,messageId,args})=>{
    const m=await Memorial.findById(args[0]);if(!m)return "Memorial unavailable.";
    await renderScreen(bot,chatId,messageId,panel("Delete memorial?",escapeHtml(m.name),[[button("Delete",`memorial:delete:${m._id}`),button("Keep",`memorial:open:${m._id}`)]]));
  },
  "memorial:delete":async({bot,chatId,messageId,args})=>{
    await Memorial.findByIdAndDelete(args[0]);await renderScreen(bot,chatId,messageId,await buildMemorialsPage());
  },
  "memorial:page": async ({ bot, chatId, messageId, args }) => {
    clearState(chatId);
    const page = parseInt(args[0], 10) || 1;
    await renderScreen(bot, chatId, messageId, await buildMemorialsPage(page));
  }
};

export const memorialStateHandlers={"memorial.add":async({bot,chatId,text})=>{
  const match=/^(\d{2}-\d{2})\s+([^,]+)(?:,\s*(.+))?$/s.exec(text);
  if(!match||!isIsoDate("2000-"+match[1])||!match[2].trim())return bot.sendMessage(chatId,"Enter a valid date and name, e.g. 04-21 John, optional note.");
  const m=await Memorial.create({date:match[1],name:match[2].trim(),relation:match[3]?.trim()||""});clearState(chatId);
  await renderScreen(bot,chatId,null,panel("Memorial saved",detail("Name",m.name)+"\n"+detail("Date",m.date),[[button("Memorials","memorial:page:1"),menu()]]));
}};
export const registerMemorial = (bot, register) => {
  register("addmemorial", async (msg, match) => {
    const chatId = msg.chat.id;
    const date = match[1];
    const name = match[2].trim();
    const relation = match[3] ? match[3].trim() : "";
    if (!isIsoDate("2000-" + date) || !name) return bot.sendMessage(chatId, "Enter a valid MM-DD date and name.");

    try {
      await Memorial.create({ date, name, relation });
      let text = `Memorial saved.\nName: ${name}\nDate: ${date}`;
      if (relation) text += `\nNote: ${relation}`;
      await bot.sendMessage(chatId, text).catch(() => {});
    } catch (err) {
      await bot.sendMessage(chatId, "Failed to save memorial.").catch(() => {});
    }
  });

  register("listmemorials", async msg => memorialCallbacks["memorial:page"]({ bot, chatId: msg.chat.id, args: ["1"] }));

  register("delmemorial", async (msg, match) => {
    const chatId = msg.chat.id;
    const id = match[1];

    try {
      const removed = await Memorial.findByIdAndDelete(id);
      await bot.sendMessage(chatId, removed ? "Memorial deleted." : "No memorial found with that ID.").catch(() => {});
    } catch {
      await bot.sendMessage(chatId, "Invalid ID.").catch(() => {});
    }
  });
};
