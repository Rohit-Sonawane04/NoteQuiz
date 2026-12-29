/**
 * Automated verification test suite for NoteQuiz Netlify Functions & Pro key logic.
 * Run with: npm run test:backend
 */

import assert from "node:assert/strict";
import crypto from "node:crypto";
import { handler as verifyKeyHandler, verifySignedProKey } from "../netlify/functions/verify-key.mjs";
import { handler as generateQuizHandler } from "../netlify/functions/generate-quiz.mjs";

const TEST_SALT = "test-notequiz-salt-1234567890";
process.env.PRO_KEY_SALT = TEST_SALT;

function signKey(plan, expiryStr, nonce, salt = TEST_SALT) {
  const sig = crypto
    .createHmac("sha256", salt)
    .update(`${plan}:${expiryStr}:${nonce}`)
    .digest("hex")
    .slice(0, 10)
    .toUpperCase();
  return `NQ-${plan}-${expiryStr}-${nonce}-${sig}`;
}

async function runTests() {
  let passed = 0;
  const check = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`  PASS: ${name}`);
  };

  console.log("\nRunning NoteQuiz backend & security tests...\n");

  // 1. Pro Key Verification
  await check("Valid 7-day Pro key verifies successfully", async () => {
    const key = signKey("7D", "20991231", "AB12CD");
    const res = await verifyKeyHandler({ httpMethod: "POST", body: JSON.stringify({ key }) });
    const data = JSON.parse(res.body);
    assert.equal(res.statusCode, 200);
    assert.equal(data.valid, true);
    assert.equal(data.plan, "7-Day Exam Pass");
    assert.ok(data.token);
  });

  await check("Valid 30-day Pro key verifies successfully", async () => {
    const key = signKey("30D", "20991231", "EF34GH");
    const checkResult = verifySignedProKey(key, TEST_SALT);
    assert.equal(checkResult.valid, true);
    assert.equal(checkResult.plan, "30-Day Exam Pass");
  });

  await check("Tampered signature is rejected (401)", async () => {
    const key = "NQ-7D-20991231-AB12CD-0000000000";
    const res = await verifyKeyHandler({ httpMethod: "POST", body: JSON.stringify({ key }) });
    const data = JSON.parse(res.body);
    assert.equal(res.statusCode, 401);
    assert.equal(data.valid, false);
  });

  await check("Expired Pro key is rejected (403)", async () => {
    const key = signKey("7D", "20200101", "DEAD11");
    const res = await verifyKeyHandler({ httpMethod: "POST", body: JSON.stringify({ key }) });
    const data = JSON.parse(res.body);
    assert.equal(res.statusCode, 403);
    assert.equal(data.valid, false);
  });

  await check("Malformed key format is rejected (400)", async () => {
    const res = await verifyKeyHandler({ httpMethod: "POST", body: JSON.stringify({ key: "FAKE-KEY" }) });
    assert.equal(res.statusCode, 400);
  });

  // 2. Generate Quiz Validation Guards
  await check("Rejects notes under 50 words (400)", async () => {
    const res = await generateQuizHandler({
      httpMethod: "POST",
      body: JSON.stringify({
        notes: "Too short notes for quiz generation.",
        mode: "mcq",
        count: 5,
        difficulty: "direct",
        language: "english"
      })
    });
    assert.equal(res.statusCode, 400);
    assert.match(JSON.parse(res.body).error, /50 words/i);
  });

  await check("Rejects Assertion-Reason without Pro key (403)", async () => {
    const notes = "word ".repeat(60).trim();
    const res = await generateQuizHandler({
      httpMethod: "POST",
      body: JSON.stringify({
        notes,
        mode: "assertion_reason",
        count: 5,
        difficulty: "exam",
        language: "english"
      })
    });
    assert.equal(res.statusCode, 403);
  });

  await check("Rejects 15 questions without Pro key (403)", async () => {
    const notes = "word ".repeat(60).trim();
    const res = await generateQuizHandler({
      httpMethod: "POST",
      body: JSON.stringify({
        notes,
        mode: "mcq",
        count: 15,
        difficulty: "direct",
        language: "english"
      })
    });
    assert.equal(res.statusCode, 403);
  });

  await check("Rejects Free input over 1,000 words (400)", async () => {
    const notes = "word ".repeat(1005).trim();
    const res = await generateQuizHandler({
      httpMethod: "POST",
      body: JSON.stringify({
        notes,
        mode: "mcq",
        count: 5,
        difficulty: "direct",
        language: "english"
      })
    });
    assert.equal(res.statusCode, 400);
    assert.match(JSON.parse(res.body).error, /1,000-word limit/i);
  });

  await check("Rejects invalid JSON body (400)", async () => {
    const res = await generateQuizHandler({
      httpMethod: "POST",
      body: "{bad json"
    });
    assert.equal(res.statusCode, 400);
  });

  await check("Rejects GET requests (405)", async () => {
    const res = await generateQuizHandler({ httpMethod: "GET" });
    assert.equal(res.statusCode, 405);
  });

  console.log(`\nAll ${passed} backend tests passed!\n`);
}

runTests().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
