import crypto from "crypto";
import JobLease from "../models/JobLease.js";

export const INSTANCE_ID = crypto.randomUUID();

/**
 * Atomically claims a named lease. Returns true if this instance now holds it
 * (it was free, expired, or already ours), false if another instance holds it.
 */
export const acquireLease = async (key, ttlMs, holder = INSTANCE_ID) => {
  const now = new Date();
  try {
    const doc = await JobLease.findOneAndUpdate(
      { key, $or: [{ expiresAt: { $lte: now } }, { holder }] },
      { $set: { holder, expiresAt: new Date(now.getTime() + ttlMs) } },
      { upsert: true, new: true }
    );
    return doc?.holder === holder;
  } catch (err) {
    /* Duplicate key on upsert means another instance holds a live lease. */
    if (err?.code === 11000) return false;
    throw err;
  }
};

export const releaseLease = async (key, holder = INSTANCE_ID) => {
  await JobLease.deleteOne({ key, holder }).catch(() => {});
};

/**
 * Runs `fn` only if the lease for `key` is acquired. The lease is deliberately
 * held for the full TTL after success so a second instance firing the same cron
 * tick moments later cannot re-run the job.
 */
export const runWithLease = async (key, ttlMs, fn) => {
  const holder = crypto.randomUUID();
  if (!(await acquireLease(key, ttlMs, holder))) {
    console.log(`⏭️ Job "${key}" skipped: lease held by another instance.`);
    return null;
  }
  try {
    return await fn();
  } catch (err) {
    await releaseLease(key, holder);
    throw err;
  }
};


// A short running lease recovers from interrupted processes. Completion is
// recorded separately and retained across deploys. Failed sends back off.
export const runScheduledOnce = async (key, fn, { now = () => new Date() } = {}) => {
  const holder = crypto.randomUUID();
  const startedAt = now();
  try {
    const doc = await JobLease.findOneAndUpdate(
      { key, expiresAt: { $lte: startedAt } },
      { $set: { holder, startedAt, expiresAt: new Date(startedAt.getTime() + 20 * 60_000) },
        $unset: { completedAt: "", failedAt: "" } },
      { upsert: true, new: true }
    );
    if (doc?.holder !== holder) return null;
  } catch (err) {
    if (err?.code === 11000) return null;
    throw err;
  }
  try {
    const result = await fn();
    const completedAt = now();
    await JobLease.updateOne({ key, holder }, {
      $set: { completedAt, expiresAt: new Date(completedAt.getTime() + 48 * 60 * 60_000) },
      $unset: { failedAt: "" }
    });
    return result;
  } catch (error) {
    const failedAt = now();
    await JobLease.updateOne({ key, holder }, {
      $set: { failedAt, expiresAt: new Date(failedAt.getTime() + 5 * 60_000) }
    }).catch(() => {});
    throw error;
  }
};
