import { resolveUserPermissions, getDefaultPermissions } from "./userService.js";
export const assignableRoles=["admin","pastor","staff","volunteer"];
const forbidden=message=>Object.assign(new Error(message),{status:403});
const invalid=message=>Object.assign(new Error(message),{status:400});
const idOf=user=>String(user?.telegramId||user?.id||"").trim();
const grants=(actor,permissions)=>actor?.role==="superadmin" || Object.entries(permissions).every(([key,value])=>!value||actor?.permissions?.[key]===true);

// Delegation cannot exceed the actor's own authority, and the primary owner,
// superadmin accounts, and the actor's own privileges are immutable here.
export function assertUserDelegation(actor,target,updates={},options={}) {
  const id=String(options.id||target?.telegramId||"").trim();
  if(!actor || (actor.role!=="superadmin" && actor.permissions?.canManageUsers!==true)) throw forbidden("User management permission required");
  if(id && (id===String(process.env.ADMIN_ID||"").trim() || id===idOf(actor))) throw forbidden("Cannot modify the primary owner or your own access");
  if(target?.role==="superadmin") throw forbidden("Super administrator access is protected");
  if(target && (!options.approving || target.status!=="pending" || target.inviteToken) && !grants(actor,resolveUserPermissions(target.role,target.permissions))) throw forbidden("Cannot manage an account with permissions beyond your own");
  if(options.assignment) {
    if (updates.permissions != null && (typeof updates.permissions!=="object" || Array.isArray(updates.permissions) || Object.values(updates.permissions).some(v=>typeof v!=="boolean"))) throw invalid("Permissions must be boolean values");
    const role=updates.role??target?.role??"admin";
    if(!assignableRoles.includes(role)) throw invalid("Choose an assignable role");
    const permissions=options.merge
      ? resolveUserPermissions(role,{...(target?.permissions||{}),...(updates.permissions||{})})
      : resolveUserPermissions(role,updates.permissions??getDefaultPermissions(role));
    if(!grants(actor,permissions)) throw forbidden("Cannot grant permissions you do not have");
  }
}
