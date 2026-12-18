import { renderScreen, escapeHtml, panel, button, menu, statusLabel } from "../ui.js";
import { setState, clearState } from "../session.js";
import EventVerse from "../../models/EventVerse.js";
import Bible from "../../models/Bible.js";
import Member from "../../models/Member.js";
import { enhanceTamil } from "../../services/aiService.js";

const bibleAliases = {
  "genesis": 1, "gen": 1, "ge": 1, "gn": 1, "exodus": 2, "exo": 2, "ex": 2, "leviticus": 3, "lev": 3, "le": 3, "lv": 3,
  "numbers": 4, "num": 4, "nu": 4, "nm": 4, "deuteronomy": 5, "deut": 5, "de": 5, "dt": 5,
  "joshua": 6, "josh": 6, "jos": 6, "judges": 7, "judg": 7, "jdg": 7, "jg": 7, "ruth": 8, "rut": 8, "ru": 8,
  "1 samuel": 9, "1 sam": 9, "1sam": 9, "1 sa": 9, "1sa": 9, "1sm": 9, "1 sm": 9, "2 samuel": 10, "2 sam": 10, "2sam": 10, "2 sa": 10, "2sa": 10, "2sm": 10, "2 sm": 10,
  "1 kings": 11, "1 kgs": 11, "1kgs": 11, "1 ki": 11, "1ki": 11, "2 kings": 12, "2 kgs": 12, "2kgs": 12, "2 ki": 12, "2ki": 12,
  "1 chronicles": 13, "1 chron": 13, "1 chr": 13, "1chr": 13, "1 ch": 13, "1ch": 13, "2 chronicles": 14, "2 chron": 14, "2 chr": 14, "2chr": 14, "2 ch": 14, "2ch": 14,
  "ezra": 15, "ezr": 15, "nehemiah": 16, "neh": 16, "ne": 16, "esther": 17, "est": 17, "esth": 17,
  "job": 18, "jb": 18, "psalms": 19, "psalm": 19, "ps": 19, "psa": 19, "proverbs": 20, "prov": 20, "pro": 20, "pr": 20,
  "ecclesiastes": 21, "ecc": 21, "eccles": 21, "ec": 21, "song of solomon": 22, "song": 22, "sos": 22, "canticles": 22,
  "isaiah": 23, "isa": 23, "is": 23, "jeremiah": 24, "jer": 24, "je": 24, "lamentations": 25, "lam": 25, "la": 25,
  "ezekiel": 26, "ezek": 26, "eze": 26, "daniel": 27, "dan": 27, "da": 27, "hosea": 28, "hos": 28, "ho": 28,
  "joel": 29, "jl": 29, "amos": 30, "am": 30, "obadiah": 31, "obad": 31, "ob": 31,
  "jonah": 32, "jon": 32, "jnh": 32, "micah": 33, "mic": 33, "mc": 33, "nahum": 34, "nah": 34, "na": 34,
  "habakkuk": 35, "hab": 35, "zephaniah": 36, "zeph": 36, "zep": 36, "zp": 36,
  "haggai": 37, "hag": 37, "hg": 37, "zechariah": 38, "zech": 38, "zec": 38, "zc": 38, "malachi": 39, "mal": 39, "ml": 39,
  "matthew": 40, "matt": 40, "mt": 40, "mark": 41, "mrk": 41, "mk": 41, "luke": 42, "luk": 42, "lk": 42,
  "john": 43, "joh": 43, "jn": 43, "acts": 44, "act": 44, "ac": 44, "romans": 45, "rom": 45, "ro": 45, "rm": 45,
  "1 corinthians": 46, "1 cor": 46, "1cor": 46, "1 co": 46, "1co": 46, "2 corinthians": 47, "2 cor": 47, "2cor": 47, "2 co": 47, "2co": 47,
  "galatians": 48, "gal": 48, "ga": 48, "ephesians": 49, "eph": 49, "philippians": 50, "phil": 50, "php": 50, "colossians": 51, "col": 51,
  "1 thessalonians": 52, "1 thess": 52, "1 the": 52, "1thess": 52, "1the": 52, "1 th": 52, "1th": 52,
  "2 thessalonians": 53, "2 thess": 53, "2 the": 53, "2thess": 53, "2the": 53, "2 th": 53, "2th": 53,
  "1 timothy": 54, "1 tim": 54, "1tim": 54, "1 ti": 54, "1ti": 54, "2 timothy": 55, "2 tim": 55, "2tim": 55, "2 ti": 55, "2ti": 55,
  "titus": 56, "tit": 56, "ti": 56, "philemon": 57, "philem": 57, "phm": 57, "hebrews": 58, "heb": 58,
  "james": 59, "jas": 59, "jm": 59, "1 peter": 60, "1 pet": 60, "1pet": 60, "1 pe": 60, "1pe": 60, "1 pt": 60, "1pt": 60,
  "2 peter": 61, "2 pet": 61, "2pet": 61, "2 pe": 61, "2pe": 61, "2 pt": 61, "2pt": 61,
  "1 john": 62, "1 joh": 62, "1joh": 62, "1 jn": 62, "1jn": 62, "1 jo": 62, "1jo": 62,
  "2 john": 63, "2 joh": 63, "2joh": 63, "2 jn": 63, "2jn": 63, "2 jo": 63, "2jo": 63,
  "3 john": 64, "3 joh": 64, "3joh": 64, "3 jn": 64, "3jn": 64, "3 jo": 64, "3jo": 64,
  "jude": 65, "jud": 65, "jd": 65, "revelation": 66, "rev": 66, "re": 66,

  // Tamil names
  "ஆதியாகமம்": 1, "யாத்திராகமம்": 2, "லேவியராகமம்": 3, "எண்ணாகமம்": 4, "உபாகமம்": 5,
  "யோசுவா": 6, "நியாயாதிபதிகள்": 7, "ரூத்": 8, "1 சாமுவேல்": 9, "2 சாமுவேல்": 10,
  "1 ராஜாக்கள்": 11, "2 ராஜாக்கள்": 12, "1 நாளாகமம்": 13, "2 நாளாகமம்": 14, "எஸ்றா": 15,
  "நெகேமியா": 16, "எஸ்தர்": 17, "யோபு": 18, "சங்கீதம்": 19, "நீதிமொழிகள்": 20,
  "பிரசங்கி": 21, "உன்னதப்பாட்டு": 22, "ஏசாயா": 23, "எரேமியா": 24, "புலம்பல்": 25,
  "எசேக்கியேல்": 26, "தானியேல்": 27, "ஓசியா": 28, "யோவேல்": 29, "ஆமோஸ்": 30,
  "ஒபதியா": 31, "யோனா": 32, "மீகா": 33, "நாகூம்": 34, "ஆபகூக்": 35,
  "செப்பனியா": 36, "ஆகாய்": 37, "சகரியா": 38, "மல்கியா": 39, "மத்தேயு": 40,
  "மாற்கு": 41, "லூக்கா": 42, "யோவான்": 43, "அப்போஸ்தலர்": 44, "ரோமர்": 45,
  "1 கொரிந்தியர்": 46, "2 கொரிந்தியர்": 47, "கலாத்தியர்": 48, "எபேசியர்": 49, "பிலிப்பியர்": 50,
  "கொலோசெயர்": 51, "1 தெசலோனிக்கேயர்": 52, "2 தெசலோனிக்கேயர்": 53, "1 தீமோத்தேயு": 54, "2 தீமோத்தேயு": 55,
  "தீத்து": 56, "பிலேமோன்": 57, "எபிரெயர்": 58, "யாக்கோபு": 59, "1 பேதுரு": 60,
  "2 பேதுரு": 61, "1 யோவான்": 62, "2 யோவான்": 63, "3 யோவான்": 64, "யூதா": 65,
  "வெளிப்படுத்தின விசேஷம்": 66
};

const getBookId = (query) => {
  if (!query) return null;
  const normalized = query.toLowerCase().trim().replace(/\./g, "");

  if (bibleAliases[normalized]) return bibleAliases[normalized];

  for (const [key, val] of Object.entries(bibleAliases)) {
    if (key.startsWith(normalized)) return val;
  }
  return null;
};


export const fetchVerseText = async (query) => {
  const regex = /^(.+?)\s+(\d+)\s*[:.]\s*(\d+)(?:\s*-\s*(\d+))?$/;
  const parts = query.match(regex);
  if (!parts) return null;

  const bookQuery = parts[1];
  const chapter = parseInt(parts[2], 10);
  const verseStart = parseInt(parts[3], 10);
  const verseEnd = parts[4] ? parseInt(parts[4], 10) : verseStart;

  const bookId = getBookId(bookQuery);
  if (!bookId || chapter < 1 || verseStart < 1 || verseEnd < verseStart || verseEnd - verseStart >= 50) return null;

  const verses = await Bible.find({
    bookId,
    chapter,
    verse: { $gte: verseStart, $lte: verseEnd }
  }).sort({ verse: 1 });

  if (!verses || verses.length === 0) return null;

  let text = "";
  for (const v of verses) {
    if (verseStart !== verseEnd) {
       text += `${v.verse}. ${v.text} `;
    } else {
       text += `${v.text} `;
    }
  }

  const bookName = verses[0].bookName;
  const citation = verseStart === verseEnd ? `${bookName} ${chapter}:${verseStart}` : `${bookName} ${chapter}:${verseStart}-${verseEnd}`;

  return `${text.trim()} (${citation})`;
};

export const buildVersesPage = async (type = null, page = 1) => {
  const query = type && type !== "all" ? { type } : {};
  const PAGE_SIZE = 5;
  const total = await EventVerse.countDocuments(query);
  const totalPages = Math.ceil(total / PAGE_SIZE) || 1;
  const currentPage = Math.max(1, Math.min(page, totalPages));
  const verses = await EventVerse.find(query)
    .sort({ _id: 1 })
    .skip((currentPage - 1) * PAGE_SIZE)
    .limit(PAGE_SIZE);

  let text = `<b>Custom event verses</b>` + (type && type !== "all" ? ` (${escapeHtml(type)})` : "") + "\n";
  text += `Page ${currentPage} of ${totalPages} · ${total} verses\n\n`;

  if (!verses.length) {
    text += "No custom verses.";
  } else {
    verses.forEach((v, i) => {
      const idx = (currentPage - 1) * PAGE_SIZE + i + 1;
      text += `${idx}. [${escapeHtml(v.type)}] ${escapeHtml(v.reference)} <code>${v._id}</code>\n`;
    });
  }

  const keyboard = [];
  if (totalPages > 1) {
    const navRow = [];
    if (currentPage > 1) {
      navRow.push({ text: "◀️ Prev", callback_data: `bible:page:${currentPage - 1}:${type || "all"}` });
    }

    if (currentPage < totalPages) {
      navRow.push({ text: "Next ▶️", callback_data: `bible:page:${currentPage + 1}:${type || "all"}` });
    }
    keyboard.push(navRow);
  }

  keyboard.unshift([button("Add custom verse","bible:add")]);
  keyboard.push(...verses.map(v=>[button(v.reference,`bible:open:${v._id}`)]));
  keyboard.push(["all","birthday","wedding"].map(key=>button((key===(type||"all")?"• ":"")+statusLabel(key),`bible:page:1:${key}`)),["youth","elder"].map(key=>button((key===type?"• ":"")+statusLabel(key),`bible:page:1:${key}`)),[button("Bible lookup","bible:lookup"),button("Tools","home:tools")]);
  return { text, keyboard };
};

const lookup = async (bot,chatId,query) => {
  const value=await fetchVerseText(query);
  if(!value) return bot.sendMessage(chatId,"Passage not found. Enter a valid reference of up to 50 verses, e.g. John 3:16 or யோவான் 3:16-18.");
  clearState(chatId);
  await renderScreen(bot,chatId,null,panel("Tamil Bible · TAOVBSI",escapeHtml(value),[[button("Find another passage","bible:lookup"),menu()]]));
};
export const bibleCallbacks = {
  "bible:add":async({bot,chatId,messageId,args})=>{
    const type=args[0];
    if(!["birthday","wedding","youth","elder"].includes(type)){
      return renderScreen(bot,chatId,messageId,panel("New custom verse","Choose a category.",[...["birthday","wedding","youth","elder"].map(key=>[button(statusLabel(key),"bible:add:"+key)]),[button("Cancel","bible:page:1:all")]]));
    }
    setState(chatId,{type:"bible.add",verseType:type});
    await renderScreen(bot,chatId,messageId,panel("New "+type+" verse","Enter a Scripture reference, e.g. John 3:16.",[[button("Cancel","bible:page:1:"+type)]]));
  },
  "bible:open":async({bot,chatId,messageId,args})=>{
    const v=await EventVerse.findById(args[0]);if(!v)return "Verse unavailable.";
    const value=await fetchVerseText(v.reference);
    await renderScreen(bot,chatId,messageId,panel(v.reference,escapeHtml(value||"Passage not found.")+"\n\nCategory: "+escapeHtml(v.type),[[button("Delete",`bible:confirmdelete:${v._id}`)],[button("Custom verses","bible:page:1:"+v.type),menu()]]));
  },
  "bible:confirmdelete":async({bot,chatId,messageId,args})=>{
    const v=await EventVerse.findById(args[0]);if(!v)return "Verse unavailable.";
    await renderScreen(bot,chatId,messageId,panel("Delete custom verse?",escapeHtml(v.reference),[[button("Delete",`bible:delete:${v._id}`),button("Keep",`bible:open:${v._id}`)]]));
  },
  "bible:delete":async({bot,chatId,messageId,args})=>{
    const v=await EventVerse.findByIdAndDelete(args[0]);await renderScreen(bot,chatId,messageId,await buildVersesPage(v?.type||null,1));
  },
  "bible:lookup": async ({bot,chatId,messageId})=>{
    setState(chatId,{type:"bible.lookup"});
    await renderScreen(bot,chatId,messageId,panel("Tamil Bible","Enter a reference in English or Tamil.\nExamples: John 3:16, சங்கீதம் 23:1-6.",[[button("Cancel","home:tools")]]));
  },
  "bible:page": async ({ bot, chatId, messageId, args }) => {
    clearState(chatId);
    const page = parseInt(args[0], 10) || 1;
    const type = ["birthday","wedding","youth","elder"].includes(args[1]) ? args[1] : null;
    await renderScreen(bot, chatId, messageId, await buildVersesPage(type, page));
  }
};
export const bibleStateHandlers={
  "bible.lookup":async({bot,chatId,text})=>lookup(bot,chatId,text),
  "bible.add":async({bot,chatId,text,state})=>{
    const value=await fetchVerseText(text);
    if(!value)return bot.sendMessage(chatId,"Passage not found. Try a valid reference of up to 50 verses.");
    await EventVerse.create({type:state.verseType,reference:text});clearState(chatId);
    await renderScreen(bot,chatId,null,panel("Verse saved",escapeHtml(value),[[button("Custom verses","bible:page:1:"+state.verseType),menu()]]));
  }
};
export const registerBible = (bot, register) => {
  register("addverse", async (msg, match) => {
    const chatId=msg.chat.id,type=match[1].toLowerCase(),reference=match[2];
    const value=await fetchVerseText(reference);
    if(!value)return bot.sendMessage(chatId,"Reference not found. Example: John 3:16");
    await EventVerse.create({type,reference});
    await renderScreen(bot,chatId,null,panel("Verse saved",escapeHtml(value),[[button("Custom verses","bible:page:1:"+type),menu()]]));
  });
  register("listverses", async(msg,match)=>bibleCallbacks["bible:page"]({bot,chatId:msg.chat.id,args:["1",match[1]?.toLowerCase()||"all"]}));
  register("delverse", async(msg,match)=>{
    const removed=await EventVerse.findByIdAndDelete(match[1]);
    await renderScreen(bot,msg.chat.id,null,panel(removed?"Verse deleted":"Verse not found","",[[button("Custom verses","bible:page:1:all"),menu()]]));
  });
  register("bible",async(msg,match)=>match[1]?lookup(bot,msg.chat.id,match[1]):bibleCallbacks["bible:lookup"]({bot,chatId:msg.chat.id}));
  const escapeRegex = (s) => String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  register("genwish", async (msg, match) => {
    const chatId = msg.chat.id;
    const searchName = match[1].trim();

    const member = await Member.findOne({
      name: { $regex: new RegExp(escapeRegex(searchName), "i") },
      isDeleted: { $ne: true }
    });

    if (!member) {
      return await bot.sendMessage(chatId, `⚠️ Member "${searchName}" not found.`).catch(() => {});
    }



    try {
      const wish = await enhanceTamil(`இனிய பிறந்தநாள் வாழ்த்துகள், ${member.name}!`, {
        type: "birthday",
        member
      });
      await renderScreen(bot,chatId,null,panel("Birthday wish · preview",escapeHtml(wish),[[button("Greetings","review:summary"),menu()]]));
    } catch {
      await bot.sendMessage(chatId,"Could not generate a preview. Try again later.");
    }
  });
};
