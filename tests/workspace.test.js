import test from "node:test";
import assert from "node:assert/strict";
import { workspaceOverview,searchWorkspace,mayRead } from "../src/api/routes/workspace.js";
import Member from "../src/models/Member.js";
import Task from "../src/models/Task.js";
import ChurchEvent from "../src/models/ChurchEvent.js";
import GreetingLog from "../src/models/GreetingLog.js";

const query = data=>({select(){return this;},sort(){return this;},limit(){return this;},lean:async()=>data});
test("Desktop overview performs no unauthorized member, event or task queries",async t=>{
  for(const model of [Member,Task,ChurchEvent]){
    t.mock.method(model,"find",()=>{throw new Error("Unauthorized data access");});
    t.mock.method(model,"countDocuments",()=>{throw new Error("Unauthorized count");});
  }
  const result=await workspaceOverview({role:"staff",permissions:{}},new Date("2026-12-18T19:30:00Z"));
  assert.equal(result.date,"2026-12-19");
  assert.equal(result.membership,null);
  assert.equal(result.tasks,null);
  assert.equal(result.agenda,null);
  assert.deepEqual(result.unavailable,[]);
  assert.equal(mayRead(null,"canManageMembers"),false);
});
test("Workspace search queries only permitted collections and escapes regex syntax",async t=>{
  const queries=[];
  t.mock.method(Member,"find",filter=>{queries.push(filter);return query([{_id:"id1",name:"Example (literal)",role:"Member"}]);});
  t.mock.method(Task,"find",()=>{throw new Error("Unauthorized task search");});
  t.mock.method(ChurchEvent,"find",()=>{throw new Error("Unauthorized event search");});
  const user={role:"staff",permissions:{canManageMembers:true}};
  const result=await searchWorkspace(user,"(literal)");
  assert.equal(queries.length,1);
  assert.equal(queries[0].$or[0].name.source,"\\(literal\\)");
  assert.deepEqual(result,[{kind:"members",id:"id1",title:"Example (literal)",subtitle:"Member"}]);
  assert.deepEqual(await searchWorkspace(user,"x"),[]);
  assert.deepEqual(await searchWorkspace(user,"x".repeat(81)),[]);
});
test("Overview returns aggregate member counts without returning profiles",async t=>{
  t.mock.method(Member,"countDocuments",async filter=>filter.isActive?12:15);
  t.mock.method(Member,"distinct",async()=>["Household 1","Household 2"]);
  const result=await workspaceOverview({role:"staff",permissions:{canManageMembers:true}});
  assert.deepEqual(result.membership,{active:12,total:15,families:2});
  assert.equal(result.tasks,null);
  assert.equal(result.greetings,null);
});

test("Dashboard celebrations select small fields and use the same IST calendar date",async t=>{
  let projection, filter;
  t.mock.method(Member,"find",criteria=>{
    filter=criteria;
    return {select(fields){projection=fields;return this;},lean:async()=>[{name:"Example",birthday:"12-19"}]};
  });
  t.mock.method(GreetingLog,"find",criteria=>{
    assert.equal(criteria.dateKey,"12-19");assert.equal(criteria.year,2026);
    return query([{status:"READY_FOR_REVIEW"}]);
  });
  const result=await workspaceOverview({role:"staff",permissions:{canSendGreetings:true}},new Date("2026-12-18T19:30:00Z"));
  assert.equal(filter.$or[0].birthday.$in[0],"12-19");
  assert.equal(projection,"name spouseName birthday wedding isMarried");
  assert.equal(result.greetings.today,1);
  assert.equal(result.greetings.pending,1);
});
