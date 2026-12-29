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
const GEMINI_TIMEOUT_MS = 9000;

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

  // Enforce Pro-only features server-side
  if (mode === "assertion_reason" && !isPro) {
    return {
      statusCode: 403,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: "Assertion-Reason mode requires an active Exam Pass Pro key." })
    };
  }
  if (count === 15 && !isPro) {
    return {
      statusCode: 403,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: "Generating 15 questions requires an active Exam Pass Pro key." })
    };
  }

  // Word limit validation
  const wordCount = countWords(notes);
  if (wordCount < 50) {
    return {
      statusCode: 400,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: "Please paste at least 50 words of notes for accurate questions." })
    };
  }
  const maxWords = isPro ? 5000 : 1000;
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

  const modelName = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const ai = new GoogleGenAI({ apiKey });

  let timeoutHandle;
  try {
    const geminiPromise = ai.models.generateContent({
      model: modelName,
      contents: `STUDENT STUDY NOTES:\n"""\n${notes}\n"""\n\nGenerate the requested JSON quiz strictly from these notes.`,
      config: {
        systemInstruction: buildSystemInstruction({ mode, count, difficulty, language }),
        responseMimeType: "application/json",
        responseSchema: buildResponseSchema(mode),
        temperature: 0.35
      }
    });

    const timeoutPromise = new Promise((_, reject) => {
      timeoutHandle = setTimeout(() => {
        const err = new Error("AI generation took too long. Please try again with 5 questions.");
        err.code = "TIMEOUT";
        reject(err);
      }, GEMINI_TIMEOUT_MS);
    });

    const response = await Promise.race([geminiPromise, timeoutPromise]);
    clearTimeout(timeoutHandle);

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
    clearTimeout(timeoutHandle);
    if (err.code === "TIMEOUT") {
      return {
        statusCode: 504,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: err.message })
      };
    }
    console.error("[generate-quiz] Error:", err.message);
    return {
      statusCode: 502,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        error: "Could not generate quiz right now. Please try again or reduce the question count to 5."
      })
    };
  }
}
