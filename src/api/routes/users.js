import { getBotInstance } from "../../bot/index.js";
import { requirePermission } from "../middleware.js";
import { getAllUsers, createUser, updateUser, deleteUser, toggleUserStatus, approveUser, revokeUser, createInviteToken } from "../../services/userService.js";
import { createRouter } from "../router.js";
import { inviteLimiter } from "../limiters.js";
import AuthorizedUser from "../../models/AuthorizedUser.js";
import { assertUserDelegation } from "../../services/accessPolicy.js";

const router = createRouter();
async function checkDelegation(req,id,options={}) {
  const cleanId=String(id||"").trim();
  const target=cleanId.startsWith("pending_invite_") && /^pending_invite_[a-f0-9]{24}$/.test(cleanId) && options.invite
    ? await AuthorizedUser.findOne({_id:cleanId.slice("pending_invite_".length),telegramId:/^pending_invite_/}).lean()
    : cleanId ? await AuthorizedUser.findOne({telegramId:cleanId}).lean() : null;
  assertUserDelegation(req.user,target,options.updates||req.body||{},{id,...options});
  return target;
}
const sendError=(res,err)=>res.status(err.status||400).json({error:err.message});
const publicUser = input => {
  if (!input) return input;
  const {inviteToken:_inviteToken,...user}=input.toObject ? input.toObject() : input;
  return {...user,telegramId:user.telegramId?.startsWith("pending_invite_") ? "pending_invite_"+user._id : user.telegramId};
};



/* User Management (Church Leaders & Staff - Full Access Control CRUD) */
router.get("/users", requirePermission("canManageUsers"), async (req, res) => {
  const users = (await getAllUsers()).map(publicUser);
  res.json({
    superAdminId: process.env.ADMIN_ID || null,
    currentUser: req.user || null,
    users
  });
});

/* CRUD CREATE: Directly register a church leader / staff */
router.post("/users", requirePermission("canManageUsers"), async (req, res) => {
  const { telegramId, name, username, role = "admin", status = "active", permissions, notes } = req.body || {};
  if (!telegramId || !name) {
    return res.status(400).json({ error: "Telegram ID and Name are required" });
  }
  try {
    if (!/^\d{1,20}$/.test(String(telegramId))) return res.status(400).json({error:"Enter a numeric Telegram user ID"});
    await checkDelegation(req,telegramId,{assignment:true,updates:{...req.body,role}});
    const user = await createUser({
      telegramId,
      name,
      username,
      role,
      status,
      permissions,
      notes,
      addedBy: req.user?.first_name || req.user?.name || req.user?.id || "Admin"
    });
    res.json({ success: true, user: publicUser(user) });
  } catch (err) {
    sendError(res,err);
  }
});

/* CRUD UPDATE: Update a leader's details, role, status, or granular permissions */
router.put("/users/:telegramId", requirePermission("canManageUsers"), async (req, res) => {
  const { telegramId } = req.params;
  const updates = req.body || {};
  if (!telegramId) return res.status(400).json({ error: "Telegram ID required" });
  try {
    if (telegramId.startsWith("pending_invite_")) return res.status(400).json({error:"Revoke and recreate invitations to change them"});
    await checkDelegation(req,telegramId,{assignment:true,merge:true});
    const user = await updateUser(telegramId, updates);
    res.json({ success: true, user: publicUser(user) });
  } catch (err) {
    sendError(res,err);
  }
});

/* CRUD DELETE: Permanently delete or revoke an authorized user */
router.delete("/users/:telegramId", requirePermission("canManageUsers"), async (req, res) => {
  const { telegramId } = req.params;
  const { hard } = req.query;
  if (!telegramId) return res.status(400).json({ error: "Telegram ID required" });
  if (process.env.ADMIN_ID && String(telegramId).trim() === String(process.env.ADMIN_ID).trim()) {
    return res.status(400).json({ error: "Cannot delete or revoke primary Super Admin" });
  }
  try {
    const target=await checkDelegation(req,telegramId,{invite:true});
    if (!target) return res.status(404).json({error:"User not found"});
    if (hard === "true" || hard === "1") {
      const user = await deleteUser(target.telegramId);
      return res.json({ success: true, user: publicUser(user), action: "deleted" });
    }
    const user = await revokeUser(target.telegramId);
    res.json({ success: true, user: publicUser(user), action: "revoked" });
  } catch (err) {
    sendError(res,err);
  }
});

/* TOGGLE STATUS: Toggle active / suspended */
router.post("/users/:telegramId/toggle-status", requirePermission("canManageUsers"), async (req, res) => {
  const { telegramId } = req.params;
  if (!telegramId) return res.status(400).json({ error: "Telegram ID required" });
  try {
    const target=await checkDelegation(req,telegramId);
    if (!target || !["active","suspended"].includes(target.status)) return res.status(409).json({error:"Only active or suspended accounts can be toggled"});
    const user = await toggleUserStatus(telegramId);
    res.json({ success: true, user: publicUser(user) });
  } catch (err) {
    sendError(res,err);
  }
});

router.post("/users/invite", inviteLimiter, requirePermission("canManageUsers"), async (req, res) => {
  const { role = "admin", permissions = null, hoursValid = 72 } = req.body || {};
  assertUserDelegation(req.user,null,req.body||{},{assignment:true});
  if (!Number.isInteger(hoursValid)||hoursValid<1||hoursValid>168) return res.status(400).json({error:"Invitation expiry must be 1–168 hours"});
  let botUsername = process.env.BOT_USERNAME || "";
  if (!botUsername) {
    const bot = getBotInstance();
    if (bot) {
      const me = await bot.getMe().catch(() => null);
      if (me?.username) botUsername = me.username;
    }
  }
  const invite = await createInviteToken({
    role,
    permissions,
    hoursValid,
    botUsername,
    createdBy: req.user?.first_name || req.user?.id || "Admin"
  });
  res.json(invite);
});

router.post("/users/approve", requirePermission("canManageUsers"), async (req, res) => {
  const { telegramId, role = "admin", permissions = null, name, username } = req.body || {};
  if (!telegramId) return res.status(400).json({ error: "Telegram ID required" });
  const target=await checkDelegation(req,telegramId,{assignment:true,approving:true,updates:{...req.body,role}});
  if (!target || target.inviteToken || target.status!=="pending") return res.status(409).json({error:"Only pending requests can be approved"});
  const user = await approveUser({
    telegramId,
    role,
    permissions,
    name,
    username,
    approvedBy: req.user?.first_name || req.user?.id || "Admin"
  });
  res.json({ success: true, user: publicUser(user) });
});

export default router;
