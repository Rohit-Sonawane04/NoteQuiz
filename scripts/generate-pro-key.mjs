/**
 * CLI utility to generate real HMAC-SHA256 signed NoteQuiz Pro Access Keys.
 *
 * Usage:
 *   PRO_KEY_SALT="your_secret_salt" node scripts/generate-pro-key.mjs --plan 7D
 *   PRO_KEY_SALT="your_secret_salt" node scripts/generate-pro-key.mjs --plan 30D --count 5
 */

import crypto from "node:crypto";
import { verifySignedProKey } from "../netlify/functions/verify-key.mjs";

const args = process.argv.slice(2);
const getArg = (flag, fallback) => {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
};

const salt = process.env.PRO_KEY_SALT;
if (!salt || salt.length < 8) {
  console.error("ERROR: Set PRO_KEY_SALT (at least 8 characters) in your environment.");
  console.error('Example (PowerShell): $env:PRO_KEY_SALT="my-super-secret-salt"; npm run generate:key -- --plan 7D');
  process.exit(1);
}

const plan = String(getArg("--plan", "7D")).toUpperCase();
if (plan !== "7D" && plan !== "30D") {
  console.error("ERROR: --plan must be 7D or 30D.");
  process.exit(1);
}

const days = plan === "30D" ? 30 : 7;
const count = Math.min(Math.max(Number(getArg("--count", "1")) || 1, 1), 100);

function formatDateIst(date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  })
    .format(date)
    .replaceAll("-", "");
}

const expiryDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
const expiryStr = formatDateIst(expiryDate);

console.log(`\nGenerated ${count} signed ${plan} NoteQuiz Pro Key(s) (expires ${expiryStr} 23:59 IST):\n`);

for (let i = 0; i < count; i += 1) {
  const nonce = crypto.randomBytes(3).toString("hex").toUpperCase(); // 6 chars
  const sig = crypto
    .createHmac("sha256", salt)
    .update(`${plan}:${expiryStr}:${nonce}`)
    .digest("hex")
    .slice(0, 10)
    .toUpperCase();
  const key = `NQ-${plan}-${expiryStr}-${nonce}-${sig}`;
  const check = verifySignedProKey(key, salt);
  console.log(`  ${key}   [verified=${check.valid}]`);
}
console.log("");
