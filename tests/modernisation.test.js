import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { setAuthorizedUserCache } from "../src/services/userService.js";
import { createSession } from "../src/services/sessionService.js";
import { encodeBackup, decodeBackup, restoreDatabaseDump, verifyBackupIntegrity } from "../src/services/backupService.js";
import { churchDate } from "../src/services/eventService.js";
import { cleanInput, safeEqual } from "../src/api/security.js";
import { permissionForBotRoute } from "../src/bot/router.js";
import { accessibleDestinations, pageFromPath, pathForPage } from "../web/src/lib/navigation.js";

test("HTTP app: authoritative staff permission prevents bulk archive/restore, CSRF enforced, JSON route errors", async t => {
  process.env.ADMIN_ID = "123";
  setAuthorizedUserCache("456", {name:"Staff fixture",role:"staff",status:"active"});
  const session = await createSession({userId:"456",role:"staff"});
  const server = createApp({ trustProxy: 0 }).listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = "http://127.0.0.1:" + server.address().port;
  const request = (url, body, csrf = true) => fetch(base + url, {
    method: body === undefined ? "GET" : "POST",
    headers: {cookie:"spbc_session=" + session.sessionId,"content-type":"application/json",...(csrf ? {"x-csrf-token":session.csrfToken} : {})},
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const me = await request("/api/me");
  assert.equal(me.status,200);
  assert.equal(me.headers.get("cache-control"),"no-store");
  assert.equal((await me.json()).user.role,"staff");
  for (const action of ["archive","delete","restore"]) {
    const result = await request("/api/members/bulk", {action,ids:["507f1f77bcf86cd799439011"]});
    assert.equal(result.status,403);
  }
  assert.equal((await request("/api/members/bulk",{action:"update",ids:[]},false)).status,403);
  const missing = await request("/api/does-not-exist");
  assert.equal(missing.status,404);
  assert.match(missing.headers.get("content-type"),/application\/json/);
  assert.equal((await request("/api/upcoming?days=100000")).status,400);
  assert.equal((await fetch(base+"/readyz")).status,503);
  const malformed = await fetch(base+"/api/members/bulk",{method:"POST",headers:{"content-type":"application/json"},body:"{"});
  assert.equal(malformed.status,400);
  setAuthorizedUserCache("456",null);
  assert.equal((await request("/api/me")).status,403);
});

test("encrypted backup preserves BSON and rejects tampering or incorrect keys", async () => {
  const key = crypto.randomBytes(32).toString("base64");
  process.env.BACKUP_ENCRYPTION_KEY = key;
  const id = new mongoose.Types.ObjectId();
  const date = new Date("2024-01-01T00:00:00Z");
  const data = { metadata:{databaseName:"fixture",exportedAt:date.toISOString()},collections:{members:[{_id:id,createdAt:date,name:"Fixture name"}]}};
  const archive = encodeBackup(data,key);
  assert.equal(archive.includes(Buffer.from("Fixture name")),false);
  const restored = decodeBackup(archive,key);
  assert.equal(restored.collections.members[0]._id.toString(),id.toString());
  assert.equal(restored.collections.members[0].createdAt.toISOString(),date.toISOString());
  const changed=Buffer.from(archive); changed[changed.length-1]^=1;
  assert.throws(()=>decodeBackup(changed,key));
  assert.throws(()=>decodeBackup(archive,crypto.randomBytes(32).toString("base64")));
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"spbc-test-backup-"));
  try {
    assert.equal((await verifyBackupIntegrity(dir)).healthy,false);
    const filename=path.join(dir,"spbc_backup_fixture.spbc.enc");
    fs.writeFileSync(filename,archive);
    assert.equal((await restoreDatabaseDump(filename)).totalRecords,1);
    const report=await verifyBackupIntegrity(dir);
    assert.equal(report.healthy,true);
    assert.equal(report.recoverable,null);
    await assert.rejects(restoreDatabaseDump(filename,{dryRun:false}));
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

test("church calendar uses India date and year even at UTC year boundary", () => {
  assert.deepEqual(churchDate(new Date("2026-12-31T20:00:00Z")), {year:2027,dateKey:"01-01",iso:"2027-01-01"});
});
test("input sanitization, unicode-safe comparison and role-aware navigation", () => {
  assert.equal(safeEqual("é","ab"),false);
  assert.equal(safeEqual("é","é"),true);
  assert.deepEqual(cleanInput(JSON.parse('{"$set":1,"valid":{"constructor":1,"name":"Sample"}}')), {valid:{name:"Sample"}});
  assert.deepEqual(accessibleDestinations({role:"volunteer",permissions:{canSendGreetings:true}}).map(x=>x.id),["today","upcoming"]);
  assert.equal(pageFromPath("/people/"),"members");
  assert.equal(pathForPage("memberForm"),"/people");
  assert.equal(permissionForBotRoute("members:delyes:123"),"canDeleteMembers");
  assert.equal(permissionForBotRoute("members:edit"),"canManageMembers");
});
