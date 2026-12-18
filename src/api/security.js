import crypto from "node:crypto";

export function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export const isTestRuntime = () => Boolean(process.env.NODE_TEST_CONTEXT);

export function cleanInput(value, depth = 0) {
  if (depth > 32) throw Object.assign(new Error("Payload nesting is too deep"), { status: 400 });
  if (value === null || typeof value !== "object") return value;
  for (const key of Object.keys(value)) {
    if (key.startsWith("$") || key.includes(".") || ["__proto__", "prototype", "constructor"].includes(key)) {
      delete value[key];
    } else {
      cleanInput(value[key], depth + 1);
    }
  }
  return value;
}
