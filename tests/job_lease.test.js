import test from "node:test";
import assert from "node:assert/strict";
import JobLease from "../src/models/JobLease.js";
import { acquireLease, releaseLease, runWithLease, runScheduledOnce } from "../src/services/jobLeaseService.js";

/* Minimal in-memory stand-in for the unique-key lease collection. */
const installFakeStore = () => {
  const store = new Map();
  JobLease.findOneAndUpdate = async (filter, update) => {
    const now = new Date();
    const cur = store.get(filter.key);
    const free = !cur || cur.expiresAt <= now || cur.holder === update.$set.holder;
    if (!free) {
      const err = new Error("E11000 duplicate key");
      err.code = 11000;
      throw err;
    }
    const doc = { key: filter.key, ...update.$set };
    store.set(filter.key, doc);
    return doc;
  };
  JobLease.updateOne = async ({key,holder},update) => {
    const record=store.get(key);if(record?.holder!==holder)return {matchedCount:0};
    Object.assign(record,update.$set||{});
    for(const field of Object.keys(update.$unset||{}))delete record[field];
    return {matchedCount:1};
  };
  JobLease.deleteOne = async ({ key, holder }) => {
    if (store.get(key)?.holder === holder) store.delete(key);
  };
  return store;
};

test("Job lease: only one instance can hold a live lease", async () => {
  installFakeStore();
  assert.equal(await acquireLease("morning", 60_000, "A"), true);
  assert.equal(await acquireLease("morning", 60_000, "B"), false);
  assert.equal(await acquireLease("morning", 60_000, "A"), true, "holder may renew");
});

test("Job lease: expired lease can be taken over", async () => {
  installFakeStore();
  assert.equal(await acquireLease("job", 1, "A"), true);
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(await acquireLease("job", 60_000, "B"), true);
});

test("Job lease: runWithLease skips when held and releases on failure", async () => {
  installFakeStore();
  await acquireLease("daily", 60_000, "other-instance");
  let ran = false;
  const realLog = console.log;
  console.log = () => {};
  try {
    assert.equal(await runWithLease("daily", 60_000, async () => { ran = true; }), null);
  } finally {
    console.log = realLog;
  }
  assert.equal(ran, false);

  await assert.rejects(runWithLease("fresh", 60_000, async () => { throw new Error("boom"); }), /boom/);
  assert.equal(await acquireLease("fresh", 60_000, "B"), true, "failed run frees the lease for retry");
  await releaseLease("fresh", "B");
});

test("Schedule catch-up selects only today's elapsed jobs in IST", async () => {
  const {dailySchedule,describeSchedule}=await import("../src/scheduler/schedulePlan.js");
  const cfg={sendTime:"06:00",reminderTime:"20:00"};
  const morning=dailySchedule(new Date("2026-12-18T00:31:00Z"),cfg);
  assert.equal(morning[0].key,"morning:2026-12-18");
  assert.equal(morning[0].due,true);
  assert.equal(morning[1].due,false);
  const next=dailySchedule(new Date("2026-12-18T18:35:00Z"),cfg);
  assert.equal(next[0].key,"morning:2026-12-19");
  assert.ok(next.every(x=>!x.due));
  const now=new Date("2026-12-18T00:32:00Z");
  const completed=describeSchedule(morning,[{key:morning[0].key,startedAt:now,completedAt:now,expiresAt:new Date(now.getTime()+86400000)}],now);
  assert.equal(completed[0].status,"completed");
  const legacy=describeSchedule(morning,[{key:morning[0].key,expiresAt:new Date(now.getTime()+86400000)}],now);
  assert.equal(legacy[0].status,"recorded");
  const retry=describeSchedule(morning,[{key:morning[0].key,startedAt:now,failedAt:now,expiresAt:new Date(now.getTime()+300000)}],now);
  assert.equal(retry[0].status,"retry_pending");
});


test("Scheduled jobs persist completion and reject simultaneous duplicate execution",async()=>{
  const store=installFakeStore();
  let count=0;
  const key="morning:"+new Date().toISOString().slice(0,10);
  const values=await Promise.all([runScheduledOnce(key,async()=>{count++;await new Promise(r=>setTimeout(r,10));return 1;}),runScheduledOnce(key,async()=>{count++;return 2;})]);
  assert.equal(count,1);
  assert.equal(values.filter(x=>x!==null).length,1);
  assert.ok(store.get(key).completedAt instanceof Date);
  assert.equal(await runScheduledOnce(key,async()=>{count++;}),null);
});

test("Failed scheduled jobs record retry state and recover after cooldown",async()=>{
  const store=installFakeStore();
  const key="reminder:test";
  await assert.rejects(runScheduledOnce(key,async()=>{throw new Error("temporary failure");}),/temporary failure/);
  assert.ok(store.get(key).failedAt instanceof Date);
  assert.equal(await runScheduledOnce(key,async()=>true),null);
  store.get(key).expiresAt=new Date(Date.now()-1);
  assert.equal(await runScheduledOnce(key,async()=>true),true);
  assert.ok(store.get(key).completedAt instanceof Date);
  assert.equal(store.get(key).failedAt,undefined);
});
