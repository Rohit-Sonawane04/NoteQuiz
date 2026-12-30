/**
 * Netlify Serverless Function: POST /.netlify/functions/generate-quiz
 * - Validates request body, sizes, word counts, mode, count, difficulty, language
 * - Verifies optional Pro Access Key via real HMAC-SHA256 validation
 * - Verifies Cloudflare Turnstile token (configurable bypass for local dev ONLY)
 * - Calls Google Gemini Flash API (@google/genai) with strict responseSchema JSON output
 * - Enforces a 9-second timeout safety budget for Netlify's 10-second free-tier limit
 */

import { GoogleGenAI, Type } from "@google/genai";
import { verifySignedProKey } from "./verify-key.mjs";

const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

const VALID_MODES = new Set(["mcq", "flashcard", "assertion_reason"]);
const VALID_COUNTS = new Set([5, 10, 15]);
const VALID_DIFFICULTIES = new Set(["direct", "exam"]);
const VALID_LANGUAGES = new Set(["english", "hindi", "hinglish"]);

const MAX_REQUEST_BYTES = 80 * 1024; // 80 KB hard limit
const GEMINI_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS) || 45000;
const PER_ATTEMPT_TIMEOUT_MS = 18000;

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite",
  "gemini-3.7-flash",
  "gemini-3.8-flash"
];

function getModelCandidates() {
  const configured = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();
  const seen = new Set();
  const candidates = [];
  for (const model of [configured, ...FALLBACK_MODELS]) {
    if (model && !seen.has(model)) {
      seen.add(model);
      candidates.push(model);
    }
  }
  return candidates;
}

function isRetryableModelError(err) {
  const status = Number(err?.status || err?.code || 0);
  if ([404, 429, 500, 502, 503, 504].includes(status)) return true;
  const msg = String(err?.message || "");
  return /503|429|404|UNAVAILABLE|RESOURCE_EXHAUSTED|NOT_FOUND|high demand|overloaded|try again later/i.test(msg);
}

function withTimeout(promise, timeoutMs) {
  if (timeoutMs <= 0) {
    const err = new Error("AI generation timed out. Please try again in a few seconds.");
    err.code = "TIMEOUT";
    return Promise.reject(err);
  }
  let timeoutHandle;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutHandle = setTimeout(() => {
      const err = new Error("AI generation timed out. Please try again in a few seconds.");
      err.code = "TIMEOUT";
      reject(err);
    }, timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timeoutHandle));
}

function countWords(text = "") {
  const cleaned = String(text).trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function buildResponseSchema(mode) {
  const itemProps = {
    id: { type: Type.INTEGER },
    question: { type: Type.STRING },
    options: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    },
    correctIndex: { type: Type.INTEGER },
    explanation: { type: Type.STRING },
    flashcardFront: { type: Type.STRING },
    flashcardBack: { type: Type.STRING }
  };

  const required = [
    "id",
    "question",
    "options",
    "correctIndex",
    "explanation",
    "flashcardFront",
    "flashcardBack"
  ];

  if (mode === "assertion_reason") {
    itemProps.assertion = { type: Type.STRING };
    itemProps.reason = { type: Type.STRING };
    required.push("assertion", "reason");
  }

  return {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING },
      mode: { type: Type.STRING },
      items: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: itemProps,
          required
        }
      }
    },
    required: ["title", "mode", "items"]
  };
}

function buildSystemInstruction({ mode, count, difficulty, language }) {
  const langRule =
    language === "hindi"
      ? "Write all questions, options, explanations, and flashcards in clear Hindi (Devanagari script)."
      : language === "hinglish"
        ? "Write all questions, options, explanations, and flashcards in natural Hinglish (Hindi written in Roman/English script mixed with key English technical terms)."
        : "Write all output in clear, crisp English.";

  const difficultyRule =
    difficulty === "exam"
      ? "Make questions exam-level, conceptual, and slightly tricky while staying 100% faithful to the supplied notes."
      : "Make questions direct and fact-based, testing key terms, definitions, and core facts from the supplied notes.";

  const modeRule =
    mode === "assertion_reason"
      ? `Generate exactly ${count} Assertion-Reason questions.
Each item MUST populate "assertion" (Statement A) and "reason" (Statement R), and "question" as "Assertion (A): ... Reason (R): ...".
The 4 options MUST be EXACTLY:
0: "Both A and R are true, and R correctly explains A."
1: "Both A and R are true, but R does not correctly explain A."
2: "A is true, but R is false."
3: "A is false, but R is true."
Ensure correctIndex (0-3) is strictly logically consistent with the supplied notes.`
      : `Generate exactly ${count} items grounded strictly in the supplied notes. Each item must have 4 plausible options and a single correctIndex (0-3), plus crisp flashcardFront and flashcardBack fields.`;

  return `You are NoteQuiz, a strict exam-prep question generator.
Follow ALL rules without exception:
1. Generate questions EXCLUSIVELY from the supplied notes.
2. NEVER introduce external syllabus facts or outside knowledge.
3. NEVER hallucinate missing information.
4. Avoid duplicate questions or testing the exact same sentence twice.
5. Generate plausible distractors drawn from the same context (avoid "None of the above" / "All of the above" everywhere).
6. ${langRule}
7. ${difficultyRule}
8. Keep every explanation concise (strictly under 25 words) citing the exact concept from the notes.
9. ${modeRule}
10. Return valid JSON matching the schema with a short 3-6 word topic "title" inferred from the notes.`;
}

async function verifyTurnstileToken(token, remoteIp) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  const allowBypass = process.env.ALLOW_LOCAL_DEV_BYPASS_TURNSTILE === "true";

  if (!secret) {
    if (allowBypass) return { ok: true, bypassed: true };
    return { ok: false, error: "Bot protection (TURNSTILE_SECRET_KEY) is not configured on the server." };
  }

  if (!token) {
    if (allowBypass) return { ok: true, bypassed: true };
    return { ok: false, error: "Please complete the human verification challenge and try again." };
  }

  const formData = new URLSearchParams();
  formData.append("secret", secret);
  formData.append("response", token);
  if (remoteIp) formData.append("remoteip", remoteIp);

  const verifyRes = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: formData.toString()
  });

  if (!verifyRes.ok) {
    return { ok: false, error: "Could not reach verification service. Please try again." };
  }

  const outcome = await verifyRes.json();
  if (!outcome.success) {
    return { ok: false, error: "Verification failed or expired. Please refresh and try again." };
  }

  return { ok: true };
}

function validateGeneratedPayload(data, expectedMode) {
  if (!data || typeof data !== "object" || !Array.isArray(data.items) || data.items.length === 0) {
    throw new Error("AI response did not contain any valid quiz items.");
  }

  const items = data.items.map((item, idx) => {
    const options = Array.isArray(item.options) ? item.options.slice(0, 4).map(String) : [];
    while (options.length < 4) options.push("Not mentioned in notes");

    const correctIndex =
      Number.isInteger(item.correctIndex) && item.correctIndex >= 0 && item.correctIndex <= 3
        ? item.correctIndex
        : 0;

    const clean = {
      id: idx + 1,
      question: String(item.question || "").trim(),
      options,
      correctIndex,
      explanation: String(item.explanation || "").trim(),
      flashcardFront: String(item.flashcardFront || item.question || "").trim(),
      flashcardBack: String(item.flashcardBack || options[correctIndex] || "").trim()
    };

    if (expectedMode === "assertion_reason") {
      clean.assertion = String(item.assertion || "").trim();
      clean.reason = String(item.reason || "").trim();
    }

    return clean;
  });

  return {
    title: String(data.title || "NoteQuiz Practice Set").trim().slice(0, 80),
    mode: expectedMode,
    items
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
      body: JSON.stringify({ error: "Method not allowed. Use POST." })
    };
  }

  if ((event.body || "").length > MAX_REQUEST_BYTES) {
    return {
      statusCode: 413,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: "Request payload is too large. Please trim your notes." })
    };
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return {
      statusCode: 400,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: "Invalid JSON request body." })
    };
  }

  const notes = String(body.notes || "").trim();
  const mode = String(body.mode || "mcq").trim();
  const count = Number(body.count);
  const difficulty = String(body.difficulty || "direct").trim();
  const language = String(body.language || "english").trim();
  const turnstileToken = String(body.turnstileToken || "").trim();
  const proKey = body.proKey ? String(body.proKey).trim() : "";

  // Validate enums
  if (!VALID_MODES.has(mode)) {
    return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: "Invalid quiz mode." }) };
  }
  if (!VALID_COUNTS.has(count)) {
    return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: "Question count must be 5, 10, or 15." }) };
  }
  if (!VALID_DIFFICULTIES.has(difficulty)) {
    return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: "Invalid difficulty level." }) };
  }
  if (!VALID_LANGUAGES.has(language)) {
    return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: "Invalid output language." }) };
  }

  // Verify optional Pro Access Key
  let isPro = false;
  if (proKey) {
    const proCheck = verifySignedProKey(proKey, process.env.PRO_KEY_SALT);
    if (!proCheck.valid) {
      return {
        statusCode: 403,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: proCheck.error || "Invalid or expired Pro Access Key." })
      };
    }
    isPro = true;
  }

  // Word limit validation (all features unlocked — up to 5,000 words)
  const wordCount = countWords(notes);
  if (wordCount < 50) {
    return {
      statusCode: 400,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: "Please paste at least 50 words of notes for accurate questions." })
    };
  }
  const maxWords = 5000;
  if (wordCount > maxWords) {
    return {
      statusCode: 400,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        error: `Input exceeds your ${maxWords.toLocaleString("en-IN")}-word limit (${wordCount} words provided).`
      })
    };
  }

  // Turnstile verification
  const remoteIp = event.headers?.["x-nf-client-connection-ip"] || event.headers?.["client-ip"] || "";
  const turnstileCheck = await verifyTurnstileToken(turnstileToken, remoteIp);
  if (!turnstileCheck.ok) {
    return {
      statusCode: 403,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: turnstileCheck.error })
    };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: "GEMINI_API_KEY is not configured on the server." })
    };
  }

  const modelCandidates = getModelCandidates();
  const ai = new GoogleGenAI({ apiKey });
  const contents = `STUDENT STUDY NOTES:\n"""\n${notes}\n"""\n\nGenerate the requested JSON quiz strictly from these notes.`;
  const config = {
    systemInstruction: buildSystemInstruction({ mode, count, difficulty, language }),
    responseMimeType: "application/json",
    responseSchema: buildResponseSchema(mode),
    temperature: 0.35,
    thinkingConfig: { thinkingLevel: "minimal" }
  };

  const deadline = Date.now() + GEMINI_TIMEOUT_MS;
  let lastError = null;

  for (let i = 0; i < modelCandidates.length; i += 1) {
    const modelName = modelCandidates[i];
    const remainingMs = deadline - Date.now();
    if (remainingMs < 1500) {
      lastError = Object.assign(new Error("AI generation timed out. Please try again in a few seconds."), {
        code: "TIMEOUT"
      });
      break;
    }

    try {
      const attemptTimeoutMs = Math.min(PER_ATTEMPT_TIMEOUT_MS, remainingMs);
      const response = await withTimeout(
        ai.models.generateContent({ model: modelName, contents, config }),
        attemptTimeoutMs
      );

      const rawText = response?.text || "";
      if (!rawText) {
        throw new Error("Gemini returned an empty response.");
      }

      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        throw new Error("Failed to parse structured JSON from AI response.");
      }

      const validated = validateGeneratedPayload(parsed, mode);
      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify(validated)
      };
    } catch (err) {
      lastError = err;
      console.warn(`[generate-quiz] Model ${modelName} failed:`, err.message);
      const hasNext = i < modelCandidates.length - 1;
      const canRetry = err.code === "TIMEOUT" || isRetryableModelError(err);
      if (!hasNext || !canRetry) {
        break;
      }
      // Brief pause before trying the next fallback model
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }

  if (lastError?.code === "TIMEOUT") {
    return {
      statusCode: 504,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: lastError.message })
    };
  }

  const isCapacityError = isRetryableModelError(lastError);
  console.error("[generate-quiz] Error:", lastError?.message || "Unknown error");
  return {
    statusCode: isCapacityError ? 503 : 502,
    headers: CORS_HEADERS,
    body: JSON.stringify({
      error: isCapacityError
        ? "AI models are experiencing temporary high demand. Please try again in a few seconds."
        : "Could not generate quiz right now. Please try again or reduce the question count to 5."
    })
  };
}
