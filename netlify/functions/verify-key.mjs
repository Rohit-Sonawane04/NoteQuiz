/**
 * Netlify Serverless Function: POST /.netlify/functions/verify-key
 * Real HMAC-SHA256 signed Pro Access Key validation without a database.
 *
 * Key Format: NQ-<PLAN>-<EXPIRY_YYYYMMDD>-<NONCE>-<SIG10>
 *   - PLAN:   7D (₹29 / 7 days) or 30D (₹49 / 30 days)
 *   - EXPIRY: UTC expiry date YYYYMMDD (valid through 23:59:59 IST)
 *   - NONCE:  4-8 uppercase alphanumeric chars (unique per issued key)
 *   - SIG10:  First 10 uppercase hex chars of HMAC-SHA256(PRO_KEY_SALT, `${PLAN}:${EXPIRY}:${NONCE}`)
 */

import crypto from "node:crypto";

const KEY_REGEX = /^NQ-(7D|30D)-(\d{8})-([A-Z0-9]{4,8})-([A-F0-9]{10})$/;

const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function computeSignature(plan, expiryStr, nonce, salt) {
  const payload = `${plan}:${expiryStr}:${nonce}`;
  return crypto
    .createHmac("sha256", salt)
    .update(payload)
    .digest("hex")
    .slice(0, 10)
    .toUpperCase();
}

/**
 * Parse YYYYMMDD as end-of-day IST (23:59:59.999 +05:30).
 */
function parseExpiryTimestampIst(expiryStr) {
  const y = Number(expiryStr.slice(0, 4));
  const m = Number(expiryStr.slice(4, 6));
  const d = Number(expiryStr.slice(6, 8));
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;

  const iso = `${expiryStr.slice(0, 4)}-${expiryStr.slice(4, 6)}-${expiryStr.slice(6, 8)}T23:59:59.999+05:30`;
  const ts = Date.parse(iso);
  return Number.isNaN(ts) ? null : ts;
}

/**
 * Verify a signed Pro Access Key using constant-time HMAC comparison.
 * Reusable by generate-quiz.mjs.
 */
export function verifySignedProKey(rawKey, salt) {
  if (!salt || typeof salt !== "string" || salt.length < 8) {
    return { valid: false, status: 500, error: "Server Pro key salt is not configured." };
  }

  const normalized = String(rawKey || "").trim().toUpperCase();
  if (!normalized) {
    return { valid: false, status: 400, error: "Pro Access Key is required." };
  }

  const match = normalized.match(KEY_REGEX);
  if (!match) {
    return {
      valid: false,
      status: 400,
      error: "Invalid key format. Expected NQ-7D-YYYYMMDD-XXXX-XXXXXXXXXX."
    };
  }

  const [, plan, expiryStr, nonce, providedSig] = match;
  const expectedSig = computeSignature(plan, expiryStr, nonce, salt);

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, status: 401, error: "Invalid Pro Access Key signature." };
  }

  const expiresAt = parseExpiryTimestampIst(expiryStr);
  if (!expiresAt) {
    return { valid: false, status: 400, error: "Key contains an invalid expiry date." };
  }

  if (Date.now() > expiresAt) {
    return { valid: false, status: 403, error: "This Pro Access Key has expired." };
  }

  const planLabel = plan === "30D" ? "30-Day Exam Pass" : "7-Day Exam Pass";
  return {
    valid: true,
    plan: planLabel,
    planCode: plan,
    expiresAt,
    token: crypto
      .createHmac("sha256", salt)
      .update(`verified:${normalized}`)
      .digest("hex")
      .slice(0, 24)
  };
}

export async function handler(event) {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: CORS_HEADERS, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: CORS_HEADERS,
      body: JSON.stringify({ valid: false, error: "Method not allowed. Use POST." })
    };
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return {
      statusCode: 400,
      headers: CORS_HEADERS,
      body: JSON.stringify({ valid: false, error: "Invalid JSON request body." })
    };
  }

  const salt = process.env.PRO_KEY_SALT;
  const result = verifySignedProKey(body.key, salt);

  if (!result.valid) {
    return {
      statusCode: result.status || 401,
      headers: CORS_HEADERS,
      body: JSON.stringify({ valid: false, error: result.error })
    };
  }

  return {
    statusCode: 200,
    headers: CORS_HEADERS,
    body: JSON.stringify({
      valid: true,
      plan: result.plan,
      expiresAt: result.expiresAt,
      token: result.token
    })
  };
}
