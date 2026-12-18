import test from "node:test";
import assert from "node:assert/strict";
import {templatePayload} from "../src/api/routes/templates.js";
import {assertUserDelegation} from "../src/services/accessPolicy.js";
import {getDefaultPermissions} from "../src/services/userService.js";
test("Template edits persist only schema fields, including poetic category",()=>{
 assert.deepEqual(templatePayload({content:" revised text ",category:"poetic",usageCount:999},true),{content:"revised text",category:"poetic"});
 assert.throws(()=>templatePayload({content:" "},true),/Message content/);
 assert.throws(()=>templatePayload({usageCount:9},true),/No editable/);
});
test("Delegated user managers cannot change themselves, grant more access, or touch superadmin",()=>{
 const actor={id:"123",role:"volunteer",permissions:{...getDefaultPermissions("volunteer"),canManageUsers:true}};
 assert.throws(()=>assertUserDelegation(actor,null,{role:"admin"},{assignment:true}),{status:403});
 assert.throws(()=>assertUserDelegation(actor,{telegramId:"123",role:"volunteer"},{}),{status:403});
 assert.throws(()=>assertUserDelegation(actor,{telegramId:"456",role:"superadmin"},{}),{status:403});
 assert.throws(()=>assertUserDelegation(actor,{telegramId:"456",status:"pending",role:"admin"},{}),{status:403});
 assert.throws(()=>assertUserDelegation(actor,null,{role:"volunteer",permissions:{canDeleteMembers:"true"}},{assignment:true}),{status:400});
 assert.doesNotThrow(()=>assertUserDelegation(actor,null,{role:"volunteer"},{assignment:true}));
});
