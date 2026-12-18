import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import crypto from "node:crypto";
import Member from "../models/Member.js";

export const PHOTO_PREFIX = "spbc/member-photos/";
const KEY_PATTERN = /^spbc\/member-photos\/[a-f0-9]{32}\.(?:jpg|png|webp|gif)$/;
const MAX_BYTES = 5 * 1024 * 1024;
const mimeExt = {"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif"};
const problem = (message,status=503) => Object.assign(new Error(message),{status});

export function photoStorageStatus(env=process.env) {
  if (process.env.NODE_TEST_CONTEXT && env===process.env) return "database";
  const values=[env.PHOTO_S3_BUCKET,env.PHOTO_S3_ACCESS_KEY_ID,env.PHOTO_S3_SECRET_ACCESS_KEY];
  return values.every(v=>typeof v==="string"&&v.trim()) ? "blomp" : values.some(Boolean) ? "incomplete" : "database";
}
let client, fingerprint;
function configuredStore() {
  const status=photoStorageStatus();
  if(status==="database") return null;
  if(status!=="blomp") throw problem("Portrait storage configuration is incomplete.");
  const config={bucket:process.env.PHOTO_S3_BUCKET.trim(),accessKeyId:process.env.PHOTO_S3_ACCESS_KEY_ID.trim(),secretAccessKey:process.env.PHOTO_S3_SECRET_ACCESS_KEY.trim()};
  const current=crypto.createHash("sha256").update(JSON.stringify(config)).digest("hex");
  if(!client||fingerprint!==current){
    client?.destroy();
    client=new S3Client({endpoint:"https://storage.blomp.com",region:"us-east-1",forcePathStyle:true,credentials:{accessKeyId:config.accessKeyId,secretAccessKey:config.secretAccessKey},requestChecksumCalculation:"WHEN_REQUIRED",responseChecksumValidation:"WHEN_REQUIRED",maxAttempts:2});
    fingerprint=current;
  }
  return createPhotoStore(client,config.bucket);
}

const magicMime = buffer => {
  if(buffer.length>=3&&buffer[0]===0xff&&buffer[1]===0xd8&&buffer[2]===0xff)return "image/jpeg";
  if(buffer.length>=8&&buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return "image/png";
  if(buffer.length>=12&&buffer.subarray(0,4).toString()==="RIFF"&&buffer.subarray(8,12).toString()==="WEBP")return "image/webp";
  if(buffer.length>=6&&["GIF87a","GIF89a"].includes(buffer.subarray(0,6).toString()))return "image/gif";
  return null;
};
function validated(buffer,contentType) {
  if(!Buffer.isBuffer(buffer)||!buffer.length||buffer.length>MAX_BYTES)throw problem("Photo exceeds the supported size.",413);
  if(!mimeExt[contentType]||magicMime(buffer)!==contentType)throw problem("Unsupported or invalid photo.",415);
  return {buffer,contentType};
}
export function decodePhoto(value,{upload=false}={}) {
  const match=typeof value==="string"&&value.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/);
  if(!match || (upload&&(value.length>200000||match[1]==="image/gif"))) throw problem("Choose a valid JPEG, PNG or WebP photo.",400);
  return validated(Buffer.from(match[2],"base64"),match[1]);
}
async function boundedBody(body,length) {
  if(!body||Number(length)>MAX_BYTES)throw problem("Photo exceeds the supported size.",413);
  const chunks=[];let total=0;
  for await(const chunk of body){
    const buffer=Buffer.from(chunk);total+=buffer.length;
    if(total>MAX_BYTES){body.destroy?.();throw problem("Photo exceeds the supported size.",413);}
    chunks.push(buffer);
  }
  return Buffer.concat(chunks,total);
}
const referenceKey=ref=>{
  const key=typeof ref==="string"&&ref.startsWith("s3:")?ref.slice(3):"";
  if(!KEY_PATTERN.test(key))throw problem("Invalid photo reference.",400);
  return key;
};
export function createPhotoStore(s3,bucket) {
  const send=async command=>{
    try{return await s3.send(command,{abortSignal:AbortSignal.timeout(12000)});}
    catch(err){throw problem(err?.$metadata?.httpStatusCode===404?"Portrait not found.":"Blomp portrait storage is unavailable.",err?.$metadata?.httpStatusCode===404?404:503);}
  };
  return {
    async put(image){
      const {buffer,contentType}=validated(image.buffer,image.contentType);
      const key=PHOTO_PREFIX+crypto.randomBytes(16).toString("hex")+"."+mimeExt[contentType];
      await send(new PutObjectCommand({Bucket:bucket,Key:key,Body:buffer,ContentType:contentType,CacheControl:"private, no-store"}));
      return "s3:"+key;
    },
    async get(ref){
      const result=await send(new GetObjectCommand({Bucket:bucket,Key:referenceKey(ref)}));
      return validated(await boundedBody(result.Body,result.ContentLength),result.ContentType);
    },
    async remove(ref){await send(new DeleteObjectCommand({Bucket:bucket,Key:referenceKey(ref)}));}
  };
}

// Legacy Telegram IDs remain usable. Never accept arbitrary URLs or filesystem paths.
export const isTelegramPhoto = ref => typeof ref==="string"&&/^[A-Za-z0-9_-]{10,512}$/.test(ref);
async function telegramPhoto(ref) {
  if(!isTelegramPhoto(ref)||!process.env.BOT_TOKEN)throw problem("Photo is unavailable.",404);
  const signal=AbortSignal.timeout(10000);
  const response=await fetch("https://api.telegram.org/bot"+process.env.BOT_TOKEN+"/getFile?file_id="+encodeURIComponent(ref),{signal});
  const data=await response.json().catch(()=>({}));
  const path=data?.result?.file_path;
  if(!data.ok||typeof path!=="string"||!/^photos\/[A-Za-z0-9_.-]+$/.test(path)||path.includes(".."))throw problem("Photo is unavailable.",404);
  const file=await fetch("https://api.telegram.org/file/bot"+process.env.BOT_TOKEN+"/"+path,{signal});
  if(!file.ok)throw problem("Photo is unavailable.",404);
  return validated(await boundedBody(file.body,file.headers.get("content-length")),file.headers.get("content-type")?.split(";")[0]||"image/jpeg");
}
export async function readMemberPhoto(ref){
  if(typeof ref!=="string"||!ref)throw problem("No photo available.",404);
  if(ref.startsWith("s3:")){
    const store=configuredStore();
    if(!store)throw problem("Portrait storage is not configured.");
    return store.get(ref);
  }
  if(ref.startsWith("data:"))return decodePhoto(ref);
  return telegramPhoto(ref);
}
export async function storeUploadedPhoto(dataUrl){
  const image=decodePhoto(dataUrl,{upload:true});
  const store=configuredStore();
  return store?store.put(image):dataUrl;
}
export async function storeTelegramPhoto(fileId){
  if(!isTelegramPhoto(fileId))throw problem("Invalid Telegram photo.",400);
  const store=configuredStore();
  return store?store.put(await telegramPhoto(fileId)):fileId;
}
export async function removeStoredPhoto(ref){
  if(typeof ref!=="string"||!ref.startsWith("s3:"))return;
  const store=configuredStore();
  if(!store)throw problem("Portrait storage is not configured.");
  await store.remove(ref);
}
// This helper never exposes an object URL or passes a storage reference to Telegram.
export async function sendMemberPhoto(bot,chatId,ref,caption=""){
  const options={caption:caption.slice(0,1000)};
  if(isTelegramPhoto(ref))return bot.sendPhoto(chatId,ref,options);
  const {buffer,contentType}=await readMemberPhoto(ref);
  return bot.sendPhoto(chatId,buffer,options,{filename:"portrait."+mimeExt[contentType],contentType});
}
export async function testPhotoStorage(){
  const store=configuredStore();
  if(!store)throw problem("Blomp is not configured.",400);
  // A disposable synthetic pixel; no real member image or name.
  const pixel=decodePhoto("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGMQKQgAIgYIBQAWTgNRo8kqfgAAAABJRU5ErkJggg==");
  const ref=await store.put(pixel);
  try{
    const result=await store.get(ref);
    if(!result.buffer.equals(pixel.buffer))throw problem("Portrait storage readback failed.");
  }finally{await store.remove(ref);}
  return true;
}

export async function cleanupOldPhoto(ref){
  if(typeof ref!=="string"||!ref.startsWith("s3:"))return;
  try{if(!await Member.exists({photo:ref}))await removeStoredPhoto(ref);}
  catch{console.warn("Portrait object cleanup deferred; review storage access.");}
}
