import Member from "../models/Member.js";
import Meta from "../models/Meta.js";
import Template from "../models/Template.js";
import { getSetting } from "../models/Settings.js";
import { enhanceTamil } from "./aiService.js";

/* ================= DATE ================= */
export const churchDate = (now = new Date()) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(now).map(({ type, value }) => [type, value]));
  return { year: Number(parts.year), dateKey: parts.month + "-" + parts.day, iso: parts.year + "-" + parts.month + "-" + parts.day };
};
export const getTodayKey = () => churchDate().dateKey;
const offsetDate = (days, now = new Date()) => {
  const date = new Date(churchDate(now).iso + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(5, 10);
};
export const getTomorrowKey = () => offsetDate(1);
const getUpcomingKeys = (days = 30, now = new Date()) => new Set(Array.from({length: days}, (_, i) => offsetDate(i, now)));

/* ================= AGE ================= */
const getAge = (dob) => {
  if (!dob) return null;

  const today = new Date();
  const birth = new Date(dob);

  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();

  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;

  return age;
};

/* ================= DESIGNATION ================= */
export const getDesignation = (m) => {
  const age = getAge(m.dob);

  if (m.isChild) return m.gender === "male" ? "மகன்" : "மகள்";

  if (age && age >= 60)
    return m.gender === "male" ? "ஐயா" : "அம்மா";

  if (m.isPastor) return "போதகர்";

  if (m.role === "treasurer") return "பொருளாளர்";
  if (m.role === "secretary") return "செயலாளர்";

  return m.gender === "male" ? "சகோதரர்" : "சகோதரி";
};

/* ================= META ================= */
const getMeta = async (key) => {
  const doc = await Meta.findOne({ key });
  return doc?.value;
};

const setMeta = async (key, value) => {
  await Meta.updateOne({ key }, { value }, { upsert: true });
};

const pickTemplate = async (type, key) => {
  const cleanType = typeof type === "string" ? type.trim() : String(type || "");
  const templates = await Template.find({ type: cleanType });

  if (!templates.length) return null;

  const lastUsed = await getMeta(key);

  let available = templates.filter(
    (t) => String(t._id) !== String(lastUsed)
  );

  if (!available.length) available = templates;

  /* 🔥 SMART SORT (least used first) */
  available.sort((a, b) => a.usageCount - b.usageCount);

  const chosen = available[0];

  /* ✅ UPDATE USAGE */
  chosen.usageCount += 1;
  chosen.lastUsedAt = new Date();
  await chosen.save();

  await setMeta(key, chosen._id);

  return chosen.content;
};

/* ================= EVENTS ================= */
export const getTodayEvents = async () => {
  const enableBday = await getSetting('enableBirthdays', true);
  const enableWed = await getSetting('enableWeddings', true);

  const todayKey = getTodayKey();

  const members = await Member.find({
    isDeleted: { $ne: true },
    isActive:  { $ne: false },
    ...(enableBday && enableWed ? { $or: [{ birthday: todayKey }, { wedding: todayKey }] } : enableBday ? { birthday: todayKey } : enableWed ? { wedding: todayKey } : { _id: null })
  });

  const birthdays = [];
  const weddings = [];
  const processed = new Set();

  for (const m of members) {
    if (enableBday && (m.birthday || "").trim() === todayKey) {
      birthdays.push(m);
    }

    if (
      enableWed && (m.wedding || "").trim() === todayKey &&
      m.isMarried &&
      !processed.has(m.name)
    ) {
      weddings.push(m);
      processed.add(m.name);
      processed.add(m.spouseName);
    }
  }

  return { birthdays, weddings };
};

/* ================= UPCOMING ================= */
export const getUpcomingEvents = async (days = 30, { projection, now = new Date() } = {}) => {
  const keys = getUpcomingKeys(days, now);
  const todayKey = churchDate(now).dateKey;
  const keysArray = Array.from(keys);

  const query = Member.find({
    isDeleted: { $ne: true },
    isActive: { $ne: false },
    $or: [{ birthday: { $in: keysArray } }, { wedding: { $in: keysArray } }]
  });
  const members = projection ? await query.select(projection).lean() : await query;

  const birthdays = [];
  const weddings = [];
  const processed = new Set();

  for (const m of members) {
    const bKey = (m.birthday || "").trim();
    if (bKey && keys.has(bKey)) {
      birthdays.push({ member: m, mmdd: bKey, isToday: bKey === todayKey });
    }

    const wKey = (m.wedding || "").trim();
    if (
      wKey &&
      keys.has(wKey) &&
      m.isMarried &&
      !processed.has(m.name)
    ) {
      weddings.push({ member: m, mmdd: wKey, isToday: wKey === todayKey });
      processed.add(m.name);
      processed.add(m.spouseName);
    }
  }

  /* Sort chronologically by distance from today (fixes SEC-07 lexical year-boundary defect) */
  const keyOrderMap = new Map(keysArray.map((k, idx) => [k, idx]));
  const byChronologicalOrder = (a, b) => {
    const orderA = keyOrderMap.get(a.mmdd) ?? 999;
    const orderB = keyOrderMap.get(b.mmdd) ?? 999;
    if (orderA !== orderB) return orderA - orderB;
    return (a.member?.name || "").localeCompare(b.member?.name || "");
  };
  birthdays.sort(byChronologicalOrder);
  weddings.sort(byChronologicalOrder);

  return { birthdays, weddings };
};


/* ================= TEMPLATE ENGINE ================= */
const processConditionals = (str, ctx) => {
  if (!str) return str;
  let res = str;
  for (const [k, v] of Object.entries(ctx)) {
    res = res.replace(new RegExp("\\{" + k + "\\}", "gi"), v === null || v === undefined ? "" : v);
  }
  
  res = res.replace(/\{if\s+([a-zA-Z0-9_]+)\s*(==|=|!=|>|<|>=|<=)\s*(\d+)\}([\s\S]*?)\{endif\}/gi, (match, varName, op, val, content) => {
    const contextVal = ctx[varName];
    if (contextVal === undefined || contextVal === null) return "";
    const left = Number(contextVal);
    const right = Number(val);
    let isTrue = false;
    
    switch (op) {
      case "==":
      case "=": isTrue = left === right; break;
      case "!=": isTrue = left !== right; break;
      case ">": isTrue = left > right; break;
      case "<": isTrue = left < right; break;
      case ">=": isTrue = left >= right; break;
      case "<=": isTrue = left <= right; break;
    }
    
    return isTrue ? content : "";
  });
  
  return res;
};

/* ================= TEMPLATE MESSAGE GENERATOR ================= */
export const generateTemplateMessage = async (m, type = "birthday", templateContent = null) => {
  let text = templateContent;
  if (!text) {
    text = await pickTemplate(type, type === "birthday" ? "b_tpl" : "w_tpl");
  }

  if (type === "birthday") {
    const age = getAge(m.dob);
    const suffix = (m.isChild || (age !== null && age < 25)) ? (m.gender === "male" ? "👦" : "👧") : "🎉🎂💐";

    let nameAccusative;
    if (age !== null && age < 30) {
      nameAccusative = m.name + " -ஐ";
    } else {
      nameAccusative = m.name + " அவர்களை";
    }

    const customVars = (m.customData && typeof m.customData === "object") ? m.customData : {};

    return processConditionals(text || "{designation} {name} {suffix}", {
      ...customVars,
      designation: getDesignation(m),
      name: nameAccusative,
      raw_name: m.name,
      suffix: suffix,
      age: age
    });
  } else {
    // wedding
    const spouseDoc = m.spouseName
      ? await Member.findOne({ name: m.spouseName, isDeleted: { $ne: true } })
      : null;

    const spouseDesig = spouseDoc
      ? getDesignation(spouseDoc)
      : (m.spouseGender === "male" ? "சகோதரன்" : "சகோதரி");

    const mDesig = getDesignation(m);
    const sName = m.spouseName ? `${spouseDesig} ${m.spouseName}` : (m.spouseGender === "male" ? "அவர் கணவர்" : "அவர் மனைவி");

    const husband = m.gender === "male"
      ? `${mDesig} ${m.name}`
      : sName;

    const wife = m.gender === "female"
      ? `${mDesig} ${m.name}`
      : sName;

    const years = getAge(m.weddingDate);
    const customVars = (m.customData && typeof m.customData === "object") ? m.customData : {};

    return processConditionals(text || "{husband} & {wife}", {
      ...customVars,
      husband: husband,
      wife: wife,
      years: years,
      age: years
    });
  }
};

/* ================= BUILD ================= */
export const buildMessages = async ({ birthdays, weddings }) => {
  const results = [];

  /* ===== BIRTHDAY ===== */
  for (const m of birthdays) {
    let text = await generateTemplateMessage(m, "birthday");
    text = await enhanceTamil(text, {
      type: "birthday",
      member: m
    });

    results.push({
      type: "birthday",
      text,
      photo: m.photo || null
    });
  }

  /* ===== WEDDING ===== */
  for (const m of weddings) {
    let text = await generateTemplateMessage(m, "wedding");
    text = await enhanceTamil(text, {
      type: "wedding",
      member: m
    });

    results.push({
      type: "wedding",
      text,
      photo: m.photo || null
    });
  }

  return results;
};

/* ================= TOMORROW EVENTS (admin reminder) ================= */
export const getTomorrowEvents = async () => {
  const enableBday = await getSetting('enableBirthdays', true);
  const enableWed = await getSetting('enableWeddings', true);

  const tomorrowKey = getTomorrowKey();

  const members = await Member.find({
    isDeleted: { $ne: true },
    isActive:  { $ne: false },
    ...(enableBday && enableWed ? { $or: [{ birthday: tomorrowKey }, { wedding: tomorrowKey }] } : enableBday ? { birthday: tomorrowKey } : enableWed ? { wedding: tomorrowKey } : { _id: null })
  });

  const birthdays = members.filter(
    (m) => enableBday && (m.birthday || "").trim() === tomorrowKey
  );

  const weddings = [];
  const processed = new Set();

  for (const m of members) {
    if (
      enableWed && (m.wedding || "").trim() === tomorrowKey &&
      m.isMarried &&
      !processed.has(m.name)
    ) {
      weddings.push(m);
      processed.add(m.name);
      processed.add(m.spouseName);
    }
  }

  return { birthdays, weddings };
};

/* ================= CALENDAR ================= */
export const getMonthlyCalendar = async (month) => {
  const members = await Member.find({
    isDeleted: { $ne: true },
    isActive:  { $ne: false }
  });

  const result = {
    birthdays: {},
    weddings: {}
  };

  members.forEach((m) => {
    if (m.birthday) {
      const [mm, dd] = m.birthday.split("-");

      if (!month || mm === month) {
        if (!result.birthdays[dd]) result.birthdays[dd] = [];
        result.birthdays[dd].push(m.name);
      }
    }

    if (m.wedding) {
      const [mm, dd] = m.wedding.split("-");

      if (!month || mm === month) {
        if (!result.weddings[dd]) result.weddings[dd] = [];
        result.weddings[dd].push(`${m.name} & ${m.spouseName}`);
      }
    }
  });

  return result;
};