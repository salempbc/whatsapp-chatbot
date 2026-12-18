import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { S3Client } from "@aws-sdk/client-s3";
import { Readable } from "node:stream";
import {createPhotoStore,decodePhoto,photoStorageStatus,sendMemberPhoto,PHOTO_PREFIX} from "../src/services/photoStorage.js";
import {sendGreetingPortrait,portraitCaption,sendMorningPortraits} from "../src/services/portraitGreetingService.js";

const PIXEL="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGMQKQgAIgYIBQAWTgNRo8kqfgAAAABJRU5ErkJggg==";
test("Private S3 portraits use opaque folder-scoped references and bounded reads",async()=>{
 const objects=new Map();
 const client={async send(command){
  const {Bucket,Key,Body,ContentType}=command.input;
  assert.equal(Bucket,"isolated-test-bucket");assert.ok(Key.startsWith(PHOTO_PREFIX));
  assert.match(Key,/^spbc\/member-photos\/[a-f0-9]{32}\.png$/);
  assert.equal(command.input.ACL,undefined);
  if(command.constructor.name==="PutObjectCommand"){objects.set(Key,{Body,ContentType});return {};}
  if(command.constructor.name==="GetObjectCommand"){const item=objects.get(Key);return {Body:Readable.from([item.Body]),ContentLength:item.Body.length,ContentType:item.ContentType};}
  if(command.constructor.name==="DeleteObjectCommand"){objects.delete(Key);return {};}
  throw Error("Unexpected method");
 }};
 const store=createPhotoStore(client,"isolated-test-bucket");
 const pixel=decodePhoto(PIXEL,{upload:true});const ref=await store.put(pixel);
 assert.match(ref,/^s3:spbc\/member-photos\//);
 assert.deepEqual(await store.get(ref),pixel);
 await assert.rejects(store.get("s3:other-folder/private.png"),{status:400});
 await store.remove(ref);assert.equal(objects.size,0);
});
test("Photo validation rejects disguised payloads and configuration never reveals credentials",()=>{
 assert.throws(()=>decodePhoto("data:image/png;base64,SGVsbG8=",{upload:true}),{status:415});
 assert.throws(()=>decodePhoto("data:image/svg+xml;base64,PHN2Zz4=",{upload:true}),{status:400});
 assert.equal(photoStorageStatus({}),"database");
 assert.equal(photoStorageStatus({PHOTO_S3_BUCKET:"bucket"}),"incomplete");
 assert.equal(photoStorageStatus({PHOTO_S3_BUCKET:"bucket",PHOTO_S3_ACCESS_KEY_ID:"fixture",PHOTO_S3_SECRET_ACCESS_KEY:"fixture"}),"blomp");
});
test("Photo delivery uploads bytes rather than the storage reference, and supports legacy Telegram IDs",async()=>{
 const calls=[];const bot={async sendPhoto(...args){calls.push(args);}};
 await sendMemberPhoto(bot,"123",PIXEL,"Happy birthday");
 assert.equal(calls[0][0],"123");assert.ok(Buffer.isBuffer(calls[0][1]));assert.equal(calls[0][2].caption,"Happy birthday");assert.equal(calls[0][3].contentType,"image/png");
 await sendMemberPhoto(bot,"123","Telegram_File_ID_123","Hello");
 assert.equal(calls[1][1],"Telegram_File_ID_123");
 await assert.rejects(sendMemberPhoto(bot,"123","https://example.com/secret","Hello"));
});
test("Greeting portrait is resolved from the current member, respects opt-out and preserves long text",async()=>{
 const messages=[];const bot={sendMessage:async(id,text)=>messages.push({id,text})};
 const calls=[];const sender=async(...args)=>calls.push(args);
 const log={memberId:"synthetic",memberName:"Audit Test",text:"x".repeat(1200),type:"birthday",photo:"stale-ref"};
 assert.equal(await sendGreetingPortrait(bot,"123",log,{memberLookup:async()=>({photo:PIXEL,photoForGreetings:false}),sender}),false);
 assert.equal(await sendGreetingPortrait(bot,"123",log,{memberLookup:async()=>({photo:PIXEL,photoForGreetings:true,isActive:true}),sender}),true);
 assert.equal(calls[0][2],PIXEL);assert.ok(portraitCaption(log).length<=1000);assert.equal(messages[0].text,log.text);
});

test("Scheduled photos are delivered only to the primary private admin and claims prevent repeat sends",async()=>{
 const old=process.env.ADMIN_ID;process.env.ADMIN_ID="900000001";
 const claimed=new Set(),sent=[],updates=[];
 const logs=[{_id:"a"},{_id:"b",status:"SKIPPED"},{_id:"c"},{_id:"d"}];
 const opts={claim:async(key,fn)=>{if(claimed.has(key))return null;claimed.add(key);return fn();},
   send:async(_bot,id,log)=>{assert.equal(id,"900000001");sent.push(log._id);if(log._id==="c")throw Error("synthetic provider outage");return true;},
   update:async(id,patch)=>updates.push({id,patch})};
 try{
   await assert.rejects(sendMorningPortraits({},"-1234",logs,opts),/Private Telegram/);
   await sendMorningPortraits({},"900000001",logs,opts);
   await sendMorningPortraits({},"900000001",logs,opts);
   assert.deepEqual(sent,["a","c","d"]);
   assert.ok(updates.find(x=>x.id==="c").patch.$set.portraitError);
   assert.ok(updates.find(x=>x.id==="d").patch.$set.portraitSentAt);
 }finally{if(old===undefined)delete process.env.ADMIN_ID;else process.env.ADMIN_ID=old;}
});

test("AWS SDK sends a path-style signed upload, read and delete to a local S3 fixture",async()=>{
 const objects=new Map();const paths=[];
 const server=http.createServer(async(req,res)=>{
   if(!req.headers.authorization?.startsWith("AWS4-HMAC-SHA256")){res.writeHead(403).end();return;}
   const path=new URL(req.url,"http://localhost").pathname;
   paths.push(path);
   if(req.method==="PUT"){const chunks=[];for await(const chunk of req)chunks.push(chunk);objects.set(path,{bytes:Buffer.concat(chunks),type:req.headers["content-type"]});res.writeHead(200,{etag:'"test"'}).end();return;}
   if(req.method==="GET"){const object=objects.get(path);if(!object){res.writeHead(404).end();return;}res.writeHead(200,{"content-type":object.type,"content-length":object.bytes.length}).end(object.bytes);return;}
   if(req.method==="DELETE"){objects.delete(path);res.writeHead(204).end();return;}
   res.writeHead(400).end();
 });
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const client=new S3Client({endpoint:"http://127.0.0.1:"+server.address().port,region:"us-east-1",forcePathStyle:true,credentials:{accessKeyId:"fixture-id",secretAccessKey:"fixture-secret"},requestChecksumCalculation:"WHEN_REQUIRED",responseChecksumValidation:"WHEN_REQUIRED",maxAttempts:1});
 try{
  const store=createPhotoStore(client,"isolated-bucket"),image=decodePhoto(PIXEL);
  const ref=await store.put(image);assert.deepEqual(await store.get(ref),image);await store.remove(ref);
  assert.equal(objects.size,0);assert.equal(paths.length,3);assert.ok(paths.every(path=>path.startsWith("/isolated-bucket/spbc/member-photos/")));
 }finally{client.destroy();await new Promise(resolve=>server.close(resolve));}
});
