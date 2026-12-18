import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import mongoose from "mongoose";

const MAGIC = Buffer.from("SPBCBK2\0");
const EJSON = mongoose.mongo.BSON.EJSON;
const excluded = name => name.startsWith("system.") || ["adminsessions", "sessions", "jobleases"].includes(name.toLowerCase());
const safeName = name => /^[a-zA-Z0-9_-]+$/.test(name) && !["__proto__", "constructor", "prototype"].includes(name);
const backupDir = target => path.resolve(target || process.env.BACKUP_DIR || path.join(os.tmpdir(), "spbc-encrypted-backups"));

function encryptionKey(encoded = process.env.BACKUP_ENCRYPTION_KEY) {
  const key = Buffer.from(encoded || "", "base64");
  if (key.length !== 32) throw new Error("BACKUP_ENCRYPTION_KEY must be a base64-encoded 32-byte key");
  return key;
}

/** Authenticated, versioned encryption. Neither records nor metadata enter the artifact in plaintext. */
export function encodeBackup(data, encodedKey) {
  const payload = zlib.gzipSync(Buffer.from(EJSON.stringify(data, { relaxed: false })));
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(encodedKey), iv);
  cipher.setAAD(MAGIC);
  const ciphertext = Buffer.concat([cipher.update(payload), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), ciphertext]);
}

export function decodeBackup(buffer, encodedKey) {
  if (!buffer.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("Not an encrypted SPBC backup");
  const start = MAGIC.length;
  if (buffer.length <= start + 28) throw new Error("Incomplete backup");
  const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey(encodedKey), buffer.subarray(start, start + 12));
  decipher.setAAD(MAGIC);
  decipher.setAuthTag(buffer.subarray(start + 12, start + 28));
  const compressed = Buffer.concat([decipher.update(buffer.subarray(start + 28)), decipher.final()]);
  return EJSON.parse(zlib.gunzipSync(compressed, { maxOutputLength: 512 * 1024 * 1024 }).toString("utf8"), { relaxed: false });
}

/** A type-preserving logical export. Not a point-in-time replica-set snapshot. */
export const createDatabaseDump = async (targetDir = null) => {
  encryptionKey(); // fail before reading any records
  const db = mongoose.connection.db;
  if (!db || mongoose.connection.readyState !== 1) throw new Error("MongoDB database connection is not active");
  const collections = (await db.listCollections({ type: "collection" }).toArray())
    .filter(col => safeName(col.name) && !excluded(col.name));
  const dumpData = {
    metadata: { formatVersion: 2, exportedAt: new Date().toISOString(), databaseName: db.databaseName, collectionsCount: collections.length },
    collections: {},
    indexes: {}
  };
  for (const col of collections) {
    const source = db.collection(col.name);
    dumpData.collections[col.name] = await source.find({}).toArray();
    dumpData.indexes[col.name] = await source.listIndexes().toArray();
  }
  const fileName = `spbc_backup_${new Date().toISOString().replace(/[:.]/g, "-")}_${crypto.randomBytes(4).toString("hex")}.spbc.enc`;
  const directory = backupDir(targetDir);
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const filePath = path.join(directory, fileName);
  const encrypted = encodeBackup(dumpData);
  fs.writeFileSync(filePath, encrypted, { mode: 0o600, flag: "wx" });
  return { filePath, fileName, sizeBytes: encrypted.length, totalRecords: Object.values(dumpData.collections).reduce((n, rows) => n + rows.length, 0), collectionsCount: collections.length };
};

/** Legacy archives are inspection-only; live recovery accepts encrypted archives into a fresh isolated DB. */
export const restoreDatabaseDump = async (archivePath, { dryRun = true, dropExisting = false } = {}) => {
  if (typeof archivePath !== "string" || !archivePath) throw new Error("Backup archive file path is required.");
  const resolvedPath = path.resolve(archivePath);
  if (!fs.existsSync(resolvedPath)) throw new Error(`Backup file not found at ${resolvedPath}`);
  const buffer = fs.readFileSync(resolvedPath);
  const encrypted = buffer.subarray(0, MAGIC.length).equals(MAGIC);
  let dump;
  if (encrypted) {
    dump = decodeBackup(buffer);
  } else {
    if (!dryRun) throw new Error("Legacy unencrypted archives are inspection-only; recover with an explicit offline migration");
    const plain = buffer[0] === 31 && buffer[1] === 139 ? zlib.gunzipSync(buffer, { maxOutputLength: 512 * 1024 * 1024 }) : buffer;
    try { dump = JSON.parse(plain.toString("utf8")); }
    catch (error) { throw new Error("Invalid JSON format in backup file", { cause: error }); }
  }
  if (!dump?.collections || typeof dump.collections !== "object" || Array.isArray(dump.collections)) throw new Error("Invalid backup archive structure");
  const names = Object.keys(dump.collections);
  const summary = { dryRun, encrypted, archivePath: resolvedPath, exportedAt: dump.metadata?.exportedAt || "unknown", sourceDatabase: dump.metadata?.databaseName || "unknown", collectionsCount: names.length, totalRecords: 0, details: {} };
  for (const name of names) {
    const records = dump.collections[name];
    if (!safeName(name) || !Array.isArray(records) || records.some(record => !record || typeof record !== "object" || Array.isArray(record))) throw new Error("Invalid collection in backup archive");
    summary.totalRecords += records.length;
    summary.details[name] = { recordCount: records.length, status: dryRun ? "simulated" : "pending" };
  }
  if (dryRun) return summary;
  const db = mongoose.connection.db;
  if (!db || mongoose.connection.readyState !== 1) throw new Error("MongoDB database connection is not active.");
  if (dropExisting || !process.env.RESTORE_DB_NAME || db.databaseName !== process.env.RESTORE_DB_NAME || db.databaseName === summary.sourceDatabase || db.databaseName === (process.env.MONGO_DB_NAME || "whatsapp-chatbot")) {
    throw new Error("Restore requires a distinct, explicitly selected empty RESTORE_DB_NAME; destructive restore is disabled.");
  }
  if ((await db.listCollections().toArray()).length) throw new Error("Restore target must be empty.");
  for (const name of names) {
    if (excluded(name)) { summary.details[name].status = "skipped_system_or_sensitive"; continue; }
    const collection = await db.createCollection(name);
    const records = dump.collections[name];
    if (records.length) await collection.insertMany(records, { ordered: true });
    const indexes = (dump.indexes?.[name] || []).filter(index => index.name !== "_id_");
    for (const index of indexes) {
      const { key, v: _version, ns: _namespace, ...options } = index;
      const normalizedKey = Object.fromEntries(Object.entries(key).map(([field, direction]) => [field, typeof direction === "string" ? direction : Number(direction)]));
      const normalizedOptions = EJSON.deserialize(EJSON.serialize(options), { relaxed: true });
      await collection.createIndex(normalizedKey, normalizedOptions);
    }
    if (await collection.countDocuments() !== records.length) throw new Error("Restore record-count mismatch");
    summary.details[name].status = "restored";
  }
  return summary;
};

/** Inspect an existing artifact; do not generate backups or claim a successful restore. */
export const verifyBackupIntegrity = async (targetDir = null) => {
  const directory = backupDir(targetDir);
  const files = fs.existsSync(directory) ? fs.readdirSync(directory)
    .filter(name => name.startsWith("spbc_backup_") && name.endsWith(".spbc.enc"))
    .sort().reverse() : [];
  if (!files.length) return { healthy: false, status: "no_local_archive", recoverable: null };
  const archivePath = path.join(directory, files[0]);
  const report = await restoreDatabaseDump(archivePath, { dryRun: true });
  const stats = fs.statSync(archivePath);
  return { healthy: true, status: "archive_authenticated", archiveName: path.basename(archivePath), archiveSizeBytes: stats.size, archiveSizeKb: Math.round(stats.size / 102.4) / 10, verifiedAt: new Date().toISOString(), exportedAt: report.exportedAt, sourceDatabase: report.sourceDatabase, collectionsCount: report.collectionsCount, totalRecords: report.totalRecords, recoverable: null, collectionDetails: report.details };
};
