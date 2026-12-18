import {sendMemberPhoto,storeTelegramPhoto,cleanupOldPhoto} from "../../services/photoStorage.js";
import Member from "../../models/Member.js";
import { findSimilar, softDeleteMember } from "../../services/memberService.js";
import { PAGE_SIZE, isIsoDate, deriveMMDD, renderScreen, escapeHtml, panel, detail, button, menu, pageOf, pager, statusLabel } from "../ui.js";
import { getState, setState, clearState } from "../session.js";

/* ================= SCREENS ================= */

const FILTER_LABELS = { active: "Active", inactive: "Inactive", all: "All" };

const listScreen = async (page, filter = "active") => {
  if (!Object.hasOwn(FILTER_LABELS,filter)) filter="active";
  let query = { isDeleted: { $ne: true } };
  if (filter === "active")   query.isActive = { $ne: false };
  if (filter === "inactive") query.isActive = false;

  const members = await Member.find(query).sort({ name: 1 });
  const p = pageOf(members,page);
  page=p.page;
  const total=p.total,start=page*PAGE_SIZE,slice=p.items;

  const rows = slice.map((m) => [{
    text: (m.isActive === false ? "" : "") + m.name,
    callback_data: `members:open:${m._id}`
  }]);

  const nav = [];
  if (page > 0) nav.push({ text: "◀ Prev", callback_data: `members:list:${page - 1}:${filter}` });
  nav.push({ text: "Add",    callback_data: "addmember:start" });
  nav.push({ text: "Search", callback_data: "members:search" });
  if (start + PAGE_SIZE < total) nav.push({ text: "Next ▶", callback_data: `members:list:${page + 1}:${filter}` });

  /* Filter tabs */
  const filterRow = ["active", "inactive", "all"].map((f) => ({
    text: f === filter ? `• ${FILTER_LABELS[f]}` : FILTER_LABELS[f],
    callback_data: `members:list:0:${f}`
  }));

  rows.push(nav);
  rows.push(filterRow);
  rows.push([
    { text: "New Members",  callback_data: "members:new" },
    { text: "Families",    callback_data: "members:family" },
    { text: "Trash",        callback_data: "members:trash" }
  ]);
  rows.push([{ text: "Home", callback_data: "home:show" }]);

  return { text: `<b>Member directory</b>\n${FILTER_LABELS[filter]} · ${p.label}\n\n${total?"Select a member to open their profile.":"No members in this view."}`, keyboard: rows };
};

const editMenuScreen = (id) => ({
  text: "Edit which field?",
  keyboard: [
    [{ text: "Name", callback_data: `members:editfield:${id}:name` }, { text: "Role", callback_data: `members:rolePicker:${id}` }],
    [{ text: "DOB", callback_data: `members:editfield:${id}:dob` }, { text: "Wedding Date", callback_data: `members:editfield:${id}:wedding` }],
    [{ text: "Family name", callback_data: `members:editfield:${id}:family` }],
    [button("Phone",`members:editfield:${id}:phone`),button("Address",`members:editfield:${id}:address`)],
    [{ text: "Toggle Child", callback_data: `members:toggle:${id}:child` }, { text: "Toggle Pastor", callback_data: `members:toggle:${id}:pastor` }],
    [{ text: "Back", callback_data: `members:open:${id}` }]
  ]
});

/* Role picker — inline buttons instead of free-text */
const rolePickerScreen = (id) => ({
  text: "Pick a role (or clear):",
  keyboard: [
    [
      { text: "Member", callback_data: `members:setrole:${id}:Member` },
      { text: "Pastor", callback_data: `members:setrole:${id}:Pastor` }
    ],
    [
      { text: "Elder", callback_data: `members:setrole:${id}:Elder` },
      { text: "Deacon", callback_data: `members:setrole:${id}:Deacon` }
    ],
    [
      { text: "Treasurer", callback_data: `members:setrole:${id}:Treasurer` },
      { text: "Secretary", callback_data: `members:setrole:${id}:Secretary` }
    ],
    [
      { text: "Worship", callback_data: `members:setrole:${id}:Worship Leader` },
      { text: "Youth", callback_data: `members:setrole:${id}:Youth Leader` }
    ],
    [
      { text: "Custom Role", callback_data: `members:editfield:${id}:role` }
    ],
    [
      { text: "None / Clear", callback_data: `members:setrole:${id}:` }
    ],
    [{ text: "Back", callback_data: `members:edit:${id}` }]
  ]
});

const sendProfile=async(bot,chatId,id,messageId=null)=>{
  const m=await Member.findById(id);
  if(!m||m.isDeleted)return renderScreen(bot,chatId,messageId,panel("Member unavailable","",[[button("Directory","members:list:0:active")]]));
  const keyboard=[
    [button("Edit profile",`members:edit:${id}`),button(m.isActive===false?"Mark active":"Mark inactive",`members:toggle:${id}:active`)],
    [button(m.isMarried?"Unlink spouse":"Link spouse",`members:${m.isMarried?"unlink":"link"}:${id}`),button(m.photo?"Change photo":"Add photo",`members:photo:${id}`)],
    ...(m.photo?[[button("View photo",`members:picture:${id}`),button("Remove photo",`members:photodel:${id}`)]]:[]),
    [button("Move to trash",`members:delete:${id}`)],[button("Directory","members:list:0:active"),menu()]
  ];
  const phone=String(m.phone||"").replace(/[^0-9]/g,"");
  if(phone.length>=10)keyboard.unshift([{text:"WhatsApp",url:`https://wa.me/${phone}`}]);
  await renderScreen(bot,chatId,messageId,panel(m.name,[
    detail("Status",m.isActive===false?statusLabel(m.status==="active"?"inactive":m.status||"inactive"):"Active"),
    detail("Gender",statusLabel(m.gender)),detail("Role",m.role||"Member"),m.isChild?"Child":"",
    detail("Phone",m.phone||"—"),detail("Address",m.address||"—"),detail("Date of birth",m.dob||m.birthday||"—"),
    detail("Family",m.familyName||"—"),detail("Spouse",m.spouseName||"—"),detail("Anniversary",m.weddingDate||m.wedding||"—")
  ].filter(Boolean).join("\n"),keyboard));
};

/* ================= ADD MEMBER FLOW ================= */

const askGender = async (bot, chatId) => {
  const state = getState(chatId);
  setState(chatId, { ...state, type: "members.addGender" });

  await bot.sendMessage(chatId, "<b>Add New member</b>\n\nStep 2 of 3 · Select gender", { parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [[
        { text: "♂ Male", callback_data: "addmember:gender:male" },
        { text: "♀ Female", callback_data: "addmember:gender:female" }
      ]]
    }
  });
};

const finishAddMember = async (bot, chatId, draft) => {
  try {
    const member = await Member.create({
      name: draft.name,
      gender: draft.gender,
      dob: draft.dob || undefined,
      birthday: deriveMMDD(draft.dob)
    });

    clearState(chatId);

    await sendProfile(bot, chatId, member._id);
  } catch (err) {
    clearState(chatId);
    const friendly = err.code === 11000 ? "a member with that name already exists" : err.message;
    await bot.sendMessage(chatId, `Could not save member: ${friendly}`);
  }
};

/* ================= SPOUSE LINK / UNLINK ================= */

const linkSpouses = async (id, spouseId, weddingDate) => {
  const m1 = await Member.findById(id);
  const m2 = await Member.findById(spouseId);
  if (!m1 || !m2 || m1.isDeleted || m2.isDeleted || m1.isActive===false || m2.isActive===false || String(id)===String(spouseId) || m1.isMarried || m2.isMarried) throw new Error("Select two active, unmarried members.");

  if (m1.gender && m2.gender && m1.gender === m2.gender) {
    throw new Error("Invalid marriage: same gender pairing not allowed");
  }

  m1.isMarried = true;
  m2.isMarried = true;
  m1.spouseId=m2._id;
  m2.spouseId=m1._id;
  m1.spouseName = m2.name;
  m2.spouseName = m1.name;
  m1.spouseGender = m2.gender;
  m2.spouseGender = m1.gender;

  if (weddingDate) {
    const mmdd = deriveMMDD(weddingDate);
    m1.weddingDate = weddingDate;
    m2.weddingDate = weddingDate;
    m1.wedding = mmdd;
    m2.wedding = mmdd;
  }

  await m1.save();
  await m2.save();
};

const unlinkSpouse = async (id) => {
  const m = await Member.findById(id);
  if (!m || m.isDeleted) return;

  const spouseName = m.spouseName;

  m.isMarried = false;
  m.spouseName = undefined;
  m.spouseGender = undefined;
  m.wedding = undefined;
  m.weddingDate = undefined;
  await m.save();

  if (spouseName) {
    const spouse = await Member.findOne({ name: spouseName });
    if (spouse && spouse.spouseName === m.name) {
      spouse.isMarried = false;
      spouse.spouseName = undefined;
      spouse.spouseGender = undefined;
      spouse.wedding = undefined;
      spouse.weddingDate = undefined;
      await spouse.save();
    }
  }
};

/* ================= CALLBACK ROUTES ================= */

export const membersCallbacks = {
  "members:list": async ({ bot, chatId, messageId, args }) => {
    clearState(chatId);
    const page = Number(args[0]) || 0;
    const filter = args[1] || "active";
    await renderScreen(bot, chatId, messageId, await listScreen(page, filter));
  },

  "members:new":async({bot,chatId,messageId,args})=>{
    const monthStart=new Date();monthStart.setDate(1);monthStart.setHours(0,0,0,0);
    const members=await Member.find({createdAt:{$gte:monthStart},isDeleted:{$ne:true}}).sort({name:1});
    const p=pageOf(members,args[0]);
    await renderScreen(bot,chatId,messageId,panel("Added this month",p.label,[
      ...p.items.map(m=>[button(m.name,`members:open:${m._id}`)]),...pager(p.page,p.pages,n=>`members:new:${n}`),[button("Directory","members:list:0:active")]
    ]));
  },
  "members:family":async({bot,chatId,messageId,args})=>{
    const members=await Member.find({isDeleted:{$ne:true},isActive:{$ne:false},familyName:{$exists:true,$nin:["",null]}}).sort({familyName:1,name:1});
    const families=new Map();for(const m of members)if(m.familyName&&!families.has(m.familyName))families.set(m.familyName,m);
    const p=pageOf([...families.values()],args[0]);
    await renderScreen(bot,chatId,messageId,panel("Families",p.total?p.label:"No families recorded. Set a family name in a member profile.",[
      ...p.items.map(m=>[button(m.familyName,`members:familyid:${m._id}:0`)]),...pager(p.page,p.pages,n=>`members:family:${n}`),[button("Directory","members:list:0:active")]
    ]));
  },
  "members:familyid":async({bot,chatId,messageId,args})=>{
    const m=await Member.findById(args[0]);if(!m||m.isDeleted||!m.familyName)return "Family unavailable.";
    const members=await Member.find({familyName:m.familyName,isDeleted:{$ne:true},isActive:{$ne:false}}).sort({name:1});
    const p=pageOf(members,args[1]);
    await renderScreen(bot,chatId,messageId,panel(m.familyName,p.label,[...p.items.map(member=>[button(member.name,`members:open:${member._id}`)]),...pager(p.page,p.pages,n=>`members:familyid:${m._id}:${n}`),[button("Families","members:family")]]));
  },
  "members:famview":async(ctx)=>{
    const m=await Member.findOne({familyName:ctx.args.join(":"),isDeleted:{$ne:true},isActive:{$ne:false}});
    if(!m)return "Family unavailable.";return membersCallbacks["members:familyid"]({...ctx,args:[String(m._id),"0"]});
  },
  "members:trash":async({bot,chatId,messageId,args})=>{
    const members=await Member.find({isDeleted:true}).sort({name:1});const p=pageOf(members,args[0]);
    await renderScreen(bot,chatId,messageId,panel("Trash",p.total?p.label:"Trash is empty.",[...p.items.map(m=>[button(m.name,`members:trashed:${m._id}`)]),...pager(p.page,p.pages,n=>`members:trash:${n}`),[button("Directory","members:list:0:active")]]));
  },
  "members:trashed": async ({ bot, chatId, messageId, args }) => {
    const id = args[0];
    const m = await Member.findById(id);
    if (!m || !m.isDeleted) return "Trashed member not found.";
    await renderScreen(bot, chatId, messageId, {
      text: `<b>Trashed Record</b>\n<i>${escapeHtml(m.name)}</i>\n\n<blockquote>Do you want to restore this member to the active roster?</blockquote>`,
      keyboard: [
        [{ text: "Restore", callback_data: `members:restore:${id}` }],
        [{ text: "Back", callback_data: "members:trash" }]
      ]
    });
  },

  "members:restore": async ({ bot, chatId, messageId, args }) => {
    const m = await Member.findById(args[0]);
    if (!m?.isDeleted) return "Member is not in trash.";
    if (m?.isDeleted) {
      m.status = "active";
      m.isDeleted = false;
      await m.save();
    }
    await renderScreen(bot, chatId, messageId, {
      text: `Restored ${m ? escapeHtml(m.name) : "Member"}`,
      keyboard: [[{ text: "Back", callback_data: "members:trash" }]]
    });
  },

  "members:search": async ({ bot, chatId }) => {
    setState(chatId, { type: "members.search" });
    await bot.sendMessage(chatId, "Enter a name, phone, role or family. Type /cancel to leave.");
  },

  "members:open": async ({ bot, chatId, messageId,args }) => {
    clearState(chatId);
    await sendProfile(bot, chatId, args[0],messageId);
  },

  "members:edit": async ({ bot, chatId, messageId, args }) => {
    await renderScreen(bot, chatId, messageId, editMenuScreen(args[0]));
  },

  /* Role picker — inline buttons, no free text */
  "members:rolePicker": async ({ bot, chatId, messageId, args }) => {
    await renderScreen(bot, chatId, messageId, rolePickerScreen(args[0]));
  },

  "members:setrole": async ({ bot, chatId, messageId,args }) => {
    const [id, role] = args;
    const m = await Member.findById(id);
    if (!m || m.isDeleted) return "Member unavailable.";

    if (!["","Member","Pastor","Elder","Deacon","Treasurer","Secretary","Worship Leader","Youth Leader"].includes(role)) return "Invalid role.";
    m.role = role || "";
    m.isPastor=/pastor/i.test(m.role);
    await m.save();
    await sendProfile(bot, chatId, id,messageId);
  },

  "members:editfield": async ({ bot, chatId, args }) => {
    const [id, field] = args;
    const prompts = {
      name:    "<b>Edit Name</b>\n\nSend new name:",
      role:    "<b>Edit Role</b>\n\nSend a custom role/designation:",
      dob:     "<b>Edit DOB</b>\n\nSend DOB as YYYY-MM-DD, or /clear to remove:",
      wedding: "<b>Edit Wedding Date</b>\n\nSend wedding date as YYYY-MM-DD, or /clear to remove:",
      family:  "<b>Edit family</b>\n\nSend a family name or /clear to remove:",
      phone:"<b>Edit phone</b>\n\nSend a phone number including country code, or /clear.",
      address:"<b>Edit address</b>\n\nSend an address or /clear."
    };

    if (!Object.hasOwn(prompts,field)) return "Unknown field.";
    const m=await Member.findById(id);if(!m||m.isDeleted)return "Member unavailable.";
    if(field==="wedding"&&!m.isMarried)return "Link a spouse before entering an anniversary.";
    setState(chatId, { type: "members.editField", id, field });
    await bot.sendMessage(chatId, prompts[field], { parse_mode: "HTML" });
    return "Type in chat";
  },

  "members:toggle": async ({ bot, chatId, messageId,args }) => {
    const [id, field] = args;
    const m = await Member.findById(id);
    if (!m || m.isDeleted) return "Member unavailable.";

    if (!["child","pastor","active"].includes(field)) return "Unknown field.";
    if (field === "child")  m.isChild  = !m.isChild;
    if (field === "pastor") { m.isPastor=!m.isPastor;m.role=m.isPastor?"Pastor":""; }
    if (field === "active") { m.status=m.isActive===false?"active":"inactive";m.isActive=m.status==="active"; }
    await m.save();

    await sendProfile(bot, chatId, id,messageId);
  },

  "members:delete": async ({ bot, chatId, messageId, args }) => {
    const id = args[0];
    await renderScreen(bot, chatId, messageId, {
      text: "Remove this member?",
      keyboard: [[
        { text: "Yes", callback_data: `members:delyes:${id}` },
        { text: "No",  callback_data: `members:open:${id}` }
      ]]
    });
  },

  "members:delyes": async ({ bot, chatId, messageId, args }) => {
    await softDeleteMember(args[0]);
    await renderScreen(bot, chatId, messageId, await listScreen(0));
  },

  "members:link":async({bot,chatId,messageId,args})=>{
    const m=await Member.findById(args[0]);if(!m||m.isDeleted||m.isMarried||m.isActive===false)return "Member unavailable or already linked.";
    const others=await Member.find({_id:{$ne:m._id},isDeleted:{$ne:true},isActive:{$ne:false},isMarried:{$ne:true},gender:{$ne:m.gender}}).sort({name:1});
    const p=pageOf(others,args[1]);
    await renderScreen(bot,chatId,messageId,panel("Link spouse",escapeHtml(m.name)+"\n"+(p.total?p.label:"No eligible unmarried members."),[...p.items.map(other=>[button(other.name,`members:pair:${m._id}:${other._id}`)]),...pager(p.page,p.pages,n=>`members:link:${m._id}:${n}`),[button("Cancel",`members:open:${m._id}`)]]));
  },
  "members:linksel":ctx=>membersCallbacks["members:pair"](ctx),
  "members:pair":async({bot,chatId,messageId,args})=>{
    const [id,spouseId]=args;
    setState(chatId,{type:"members.linkWedding",id,spouseId});
    await renderScreen(bot,chatId,messageId,panel("Wedding date","Enter YYYY-MM-DD or choose No date.",[[button("No date","members:linkskip"),button("Cancel",`members:open:${id}`)]]));
  },
  "members:linkskip":async({bot,chatId})=>{
    const state=getState(chatId);if(state?.type!=="members.linkWedding")return "This form has expired.";return membersStateHandlers["members.linkWedding"]({bot,chatId,state,text:"/skip"});
  },
  "members:unlink": async ({ bot, chatId, messageId, args }) => {
    const id = args[0];
    await renderScreen(bot, chatId, messageId, {
      text: "Unlink spouse?",
      keyboard: [[
        { text: "Yes", callback_data: `members:unlinkyes:${id}` },
        { text: "No",  callback_data: `members:open:${id}` }
      ]]
    });
  },

  "members:unlinkyes": async ({ bot, chatId, messageId,args }) => {
    await unlinkSpouse(args[0]);
    await sendProfile(bot, chatId, args[0],messageId);
  },

  "members:picture":async({bot,chatId,args})=>{const m=await Member.findById(args[0]);if(!m||m.isDeleted||!m.photo)return "No photo available.";await sendMemberPhoto(bot,chatId,m.photo,String(m.name).slice(0,800));},
  "members:photo": async ({ bot, chatId, args }) => {
    setState(chatId, { type: "members.photo", memberId: args[0] });
    await bot.sendMessage(chatId, "Send photo:");
  },

  "members:photodel": async ({ bot, chatId, args }) => {
    const id = args[0];
    const member=await Member.findOneAndUpdate({_id:id,isDeleted:{$ne:true}},{$unset:{photo:""}},{returnDocument:"before"});
    if(member?.photo)await cleanupOldPhoto(member.photo);
    await bot.sendMessage(chatId, "Photo removed");
    await sendProfile(bot, chatId, id);
  },

  "addmember:start": async ({ bot, chatId }) => {
    setState(chatId, { type: "members.addName" });
    await bot.sendMessage(chatId, "<b>Add New member</b>\n\nStep 1 of 3 · Enter full name", { parse_mode: "HTML" });
  },

  "addmember:continue": async ({ bot, chatId }) => {
    const state = getState(chatId);
    if (state?.type!=="members.addConfirm") return "This form has expired.";
    await askGender(bot, chatId);
  },

  "addmember:cancel": async ({ bot, chatId }) => {
    clearState(chatId);
    await renderScreen(bot,chatId,null,await listScreen(0));
  },

  "addmember:dobskip":async({bot,chatId})=>{const state=getState(chatId);if(state?.type!=="members.addDob")return "This form has expired.";return membersStateHandlers["members.addDob"]({bot,chatId,text:"/skip",state});},
  "addmember:gender": async ({ bot, chatId, args }) => {
    const state = getState(chatId);
    if (state?.type!=="members.addGender" || !["male","female"].includes(args[0])) return "This form has expired.";

    state.draft.gender = args[0];
    state.type = "members.addDob";
    setState(chatId, state);

    await renderScreen(bot,chatId,null,panel("New member · 3 of 3","Enter date of birth as YYYY-MM-DD.",[[button("Skip","addmember:dobskip"),button("Cancel","addmember:cancel")]]));
  }
};

const escapeRegex = (s) => String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Both slash search and the directory Search button use the same bounded query.
export async function searchMembers(bot, chatId, text) {
  const query = String(text || "").trim();
  if (!query) return membersCallbacks["members:search"]({ bot, chatId });
  if (query.length > 120) return bot.sendMessage(chatId, "Enter a search of up to 120 characters.");
  const rgx = new RegExp(escapeRegex(query), "i");
  const members = await Member.find({
    $or: ["name", "phone", "role", "familyName"].map(field => ({ [field]: rgx })),
    isDeleted: { $ne: true }
  }).sort({ name: 1 }).limit(11);
  clearState(chatId);
  const header = members.length ? `<b>Search: ${escapeHtml(query)}</b>\nSelect a member.` : "No matching members.";
  const rows = members.slice(0, 10).map(m => [
    { text: m.name + (m.phone ? ` · ${m.phone}` : ""), callback_data: `members:open:${m._id}` }
  ]);
  rows.push([{ text: "Search again", callback_data: "members:search" }, { text: "Directory", callback_data: "members:list:0:active" }]);
  const textToShow = members.length > 10 ? header + "\nShowing the first 10 results; try a narrower search." : header;
  await renderScreen(bot, chatId, null, { text: textToShow, keyboard: rows });
}

/* ================= TEXT-INPUT (STATE) ROUTES ================= */

export const membersStateHandlers = {
  "members.search": async ({ bot, chatId, text }) => searchMembers(bot, chatId, text),

  "members.addName": async ({ bot, chatId, text }) => {
    if (!text.trim() || text.length>200) return bot.sendMessage(chatId,"Enter a name up to 200 characters.");
    const similar = await findSimilar(text);

    if (similar.length) {
      setState(chatId, { type: "members.addConfirm", draft: { name: text } });

      return bot.sendMessage(
        chatId,
        `Similar member(s) already exist: ${similar.map((m) => m.name).join(", ")}\n\nContinue adding "${text}"?`,
        {
          reply_markup: {
            inline_keyboard: [[
              { text: "Continue", callback_data: "addmember:continue" },
              { text: "Cancel",   callback_data: "addmember:cancel" }
            ]]
          }
        }
      );
    }

    setState(chatId, { type: "members.addGender", draft: { name: text } });
    await askGender(bot, chatId);
  },

  /* Guard: if user types text while on the duplicate-confirm screen, remind them to tap a button */
  "members.addConfirm": async ({ bot, chatId }) => {
    await bot.sendMessage(chatId, "Please tap Continue or Cancel above.");
  },

  "members.addDob": async ({ bot, chatId, text, state }) => {
    if (text === "/skip") return finishAddMember(bot, chatId, state.draft);

    if (!isIsoDate(text)) {
      return bot.sendMessage(chatId, "Invalid format. Use YYYY-MM-DD or /skip:");
    }

    state.draft.dob = text;
    await finishAddMember(bot, chatId, state.draft);
  },

  "members.linkWedding": async ({ bot, chatId, text, state }) => {
    const weddingDate = text === "/skip" ? null : text;

    if (weddingDate && !isIsoDate(weddingDate)) {
      return bot.sendMessage(chatId, "Invalid format. Use YYYY-MM-DD or /skip:");
    }

    try {
      await linkSpouses(state.id, state.spouseId, weddingDate);
      clearState(chatId);

      await sendProfile(bot, chatId, state.id);
    } catch (err) {
      clearState(chatId);
      await bot.sendMessage(chatId, `Could not link: ${err.message}`);
    }
  },

  "members.editField": async ({ bot, chatId, text, state }) => {
    const { id, field } = state;
    const m = await Member.findById(id);

    if (!m || m.isDeleted) {
      clearState(chatId);
      return bot.sendMessage(chatId, "Member not found");
    }

    try {
      if (field === "name") {
        if (!text || text === "/clear") {
          return bot.sendMessage(chatId, "Name can't be empty. Send a new name:");
        }

        const oldName = m.name;
        m.name = text;
        await m.save();
        /* Keep spouse's spouseName in sync */
        await Member.updateMany({ spouseName: oldName }, { spouseName: text });

      } else if (field === "dob") {
        if (text === "/clear") {
          m.dob = undefined;
          m.birthday = undefined;
        } else {
          if (!isIsoDate(text)) return bot.sendMessage(chatId, "Invalid format. Use YYYY-MM-DD or /clear:");
          m.dob = text;
          m.birthday = deriveMMDD(text);
        }
        await m.save();

      } else if (field === "wedding") {
        if (text === "/clear") {
          m.weddingDate = undefined;
          m.wedding = undefined;
          await m.save();
          /* Mirror clear to spouse */
          if (m.spouseName) {
            await Member.updateOne(
              { name: m.spouseName },
              { $unset: { weddingDate: "", wedding: "" } }
            );
          }
        } else {
          if (!isIsoDate(text)) return bot.sendMessage(chatId, "Invalid format. Use YYYY-MM-DD or /clear:");
          const mmdd = deriveMMDD(text);
          m.weddingDate = text;
          m.wedding = mmdd;
          await m.save();
          /* Mirror new date to spouse */
          if (m.spouseName) {
            await Member.updateOne(
              { name: m.spouseName },
              { weddingDate: text, wedding: mmdd }
            );
          }
        }
      } else if (field === "family") {
        if (text === "/clear") {
          m.familyName = undefined;
          await m.save();
        } else {
          m.familyName = text;
          await m.save();
        }
      } else if (field === "role") {
        if (text === "/clear") {
          m.role = "";
          m.isPastor = false;
          await m.save();
        } else {
          m.role = text;
          await m.save();
        }
      } else if (["phone","address"].includes(field)) {
        if(field==="phone"&&text!=="/clear"&&!/^\+?[0-9 ()-]{7,24}$/.test(text))return bot.sendMessage(chatId,"Enter a valid phone number or /clear.");
        m[field]=text==="/clear"?"":text;await m.save();
      } else return "Unknown field.";

      clearState(chatId);
      await sendProfile(bot, chatId, id);
    } catch (err) {
      clearState(chatId);
      const friendly = err.code === 11000 ? "a member with that name already exists" : err.message;
      await bot.sendMessage(chatId, `Could not update: ${friendly}`);
    }
  }
};

export const handlePhotoUpload = async ({ bot, chatId, fileId, state }) => {
  const member=await Member.findOne({_id:state.memberId,isDeleted:{$ne:true}});
  if(!member){clearState(chatId);return bot.sendMessage(chatId,"Member unavailable.");}
  const previous=member.photo;
  const photo=await storeTelegramPhoto(fileId);
  try{member.photo=photo;await member.save();}catch(err){await cleanupOldPhoto(photo);throw err;}
  await cleanupOldPhoto(previous);
  clearState(chatId);
  await bot.sendMessage(chatId, "Photo saved");
  await sendProfile(bot, chatId, state.memberId);
};

