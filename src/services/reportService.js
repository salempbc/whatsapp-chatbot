import Member from "../models/Member.js";
import ChurchEvent from "../models/ChurchEvent.js";
import Task from "../models/Task.js";
import GreetingLog from "../models/GreetingLog.js";
import { churchDate } from "./eventService.js";

/**
 * 📊 ADVANCED REPORTING & ANALYTICS SERVICE
 */
export const getChurchStatistics = async () => {
  const allMembers = await Member.find().select("name status isDeleted isActive gender isMarried isChild familyName role ministry dob").lean();
  const totalRecords = allMembers.length;
  const activeMembers = allMembers.filter(m => m.status === "active" && !m.isDeleted);
  const inactiveMembers = allMembers.filter(m => m.status === "inactive" && !m.isDeleted);
  const transferredMembers = allMembers.filter(m => m.status === "transferred" && !m.isDeleted);
  const deceasedMembers = allMembers.filter(m => m.status === "deceased" && !m.isDeleted);
  const archivedMembers = allMembers.filter(m => m.status === "archived" || m.isDeleted);

  // Demographic breakdowns
  const maleCount = activeMembers.filter(m => m.gender === "male").length;
  const femaleCount = activeMembers.filter(m => m.gender === "female").length;
  const marriedCount = activeMembers.filter(m => m.isMarried).length;
  const childrenCount = activeMembers.filter(m => m.isChild).length;

  // Family counting without duplicates
  const familyNames = new Set(activeMembers.map(m => m.familyName?.trim()).filter(Boolean));

  // Role distribution
  const roles = Object.create(null);
  for (const m of activeMembers) {
    const r = m.role || "Member";
    roles[r] = (roles[r] || 0) + 1;
  }

  // Ministries
  const ministries = Object.create(null);
  for (const m of activeMembers) {
    if (m.ministry) {
      ministries[m.ministry] = (ministries[m.ministry] || 0) + 1;
    }
  }

  // Tasks analytics
  const allTasks = await Task.find().select("status completed dueDate").lean();
  const openTasks = allTasks.filter(t => ["todo", "in_progress", "waiting"].includes(t.status));
  const completedTasks = allTasks.filter(t => t.status === "completed");
  const cancelledTasks = allTasks.filter(t => t.status === "cancelled");

  const todayStr = churchDate().iso;
  const ageGroups = { "Under 18": 0, "18–35": 0, "36–59": 0, "60+": 0, "Unknown": 0 };
  for (const member of activeMembers) {
    const dob = member.dob;
    if (typeof dob !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dob) || !Number.isFinite(Date.parse(dob)) || new Date(dob).toISOString().slice(0,10)!==dob || dob>todayStr) { ageGroups.Unknown++; continue; }
    const age=Number(todayStr.slice(0,4))-Number(dob.slice(0,4))-(todayStr.slice(5)<dob.slice(5)?1:0);
    ageGroups[age<18?"Under 18":age<=35?"18–35":age<=59?"36–59":"60+"]++;
  }
  const overdueTasks = openTasks.filter(t => t.dueDate && t.dueDate < todayStr);

  // Events analytics
  const allEvents = await ChurchEvent.find().select("startDate status").lean();
  const upcomingEvents = allEvents.filter(e => ["scheduled","draft"].includes(e.status) && e.startDate >= todayStr);

  // Greetings analytics
  const currentYear = churchDate().year;
  const greetings = await GreetingLog.find({ year: currentYear }).select("status").lean();
  const greetingsShared = greetings.filter(g => g.status === "MARKED_AS_SHARED").length;
  const greetingsEdited = greetings.filter(g => g.status === "EDITED").length;
  const greetingsSkipped = greetings.filter(g => g.status === "SKIPPED").length;

  const membership = {
    totalRecords,
    activeCount: activeMembers.length,
    inactiveCount: inactiveMembers.length,
    transferredCount: transferredMembers.length,
    deceasedCount: deceasedMembers.length,
    archivedCount: archivedMembers.length,
    familiesCount: familyNames.size,
    gender: { male: maleCount, female: femaleCount },
    marriedCount,
    childrenCount,
    roles,
    ministries,
    ageGroups
  };

  return {
    membership,
    members: membership, // WebApp compatibility alias
    tasks: {
      total: allTasks.length,
      open: openTasks.length,
      completed: completedTasks.length,
      cancelled: cancelledTasks.length,
      overdue: overdueTasks.length,
      completionRate: allTasks.length > 0 ? Math.round((completedTasks.length / allTasks.length) * 100) : 0
    },
    events: {
      total: allEvents.length,
      upcoming: upcomingEvents.length
    },
    greetings: {
      totalPrepared: greetings.length,
      sharedCount: greetingsShared,
      editedCount: greetingsEdited,
      skippedCount: greetingsSkipped
    }
  };
};

/**
 * 🛡️ DATA QUALITY AUDIT REPORT
 */
export const getDataQualityReport = async () => {
  const members = await Member.find({ isDeleted: { $ne: true } }).select("name dob weddingDate isMarried spouseName spouseGender gender").lean();
  const issues = [];

  for (const m of members) {
    if (!m.name || m.name.trim().length < 2) {
      issues.push({ id: m._id, memberName: m.name || "Unknown", severity: "HIGH", issue: "Missing or truncated name" });
    }
    if (m.dob && !/^\d{4}-\d{2}-\d{2}$/.test(m.dob)) {
      issues.push({ id: m._id, memberName: m.name, severity: "MEDIUM", issue: `Invalid DOB format (${m.dob})` });
    }
    if (m.weddingDate && !/^\d{4}-\d{2}-\d{2}$/.test(m.weddingDate)) {
      issues.push({ id: m._id, memberName: m.name, severity: "MEDIUM", issue: `Invalid wedding date format (${m.weddingDate})` });
    }
    if (m.isMarried && !m.spouseName) {
      issues.push({ id: m._id, memberName: m.name, severity: "HIGH", issue: "Marked as married but missing spouse name" });
    }
    if (m.isMarried && m.spouseGender && m.gender === m.spouseGender) {
      issues.push({ id: m._id, memberName: m.name, severity: "CRITICAL", issue: "Inconsistent marital gender pairing" });
    }
  }

  const inconsistencies = issues.map(i => ({
    id: i.id,
    name: i.memberName,
    memberName: i.memberName,
    type: i.severity,
    severity: i.severity,
    issue: i.issue
  }));

  const affectedRecords = new Set(issues.map(issue=>String(issue.id))).size;
  return {
    totalChecked: members.length, affectedRecords,
    issuesFound: issues.length,
    healthScore: members.length > 0 ? Math.max(0, Math.round(((members.length - affectedRecords) / members.length) * 100)) : null,
    issues,
    inconsistencies // WebApp compatibility alias
  };
};
