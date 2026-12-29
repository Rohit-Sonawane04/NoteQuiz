/**
 * Zero-Database Quiz Sharing Manager using lz-string URL hash compression.
 * - Caps shared links at 10 questions to stay within safe browser URL limits
 * - Never includes API keys, Pro keys, or sensitive data
 * - Validates decoded payloads strictly before rendering
 */

const MAX_SHARED_QUESTIONS = 10;
const HASH_PREFIX = "#quiz=";
const VALID_MODES = new Set(["mcq", "flashcard", "assertion_reason"]);

function getLzString() {
  if (typeof window !== "undefined" && window.LZString) {
    return window.LZString;
  }
  return null;
}

/**
 * Strip any unnecessary fields and cap at 10 questions.
 */
function sanitizeQuizForSharing(quiz) {
  const safeMode = VALID_MODES.has(quiz?.mode) ? quiz.mode : "mcq";
  const safeTitle = String(quiz?.title || "NoteQuiz Challenge").slice(0, 100);
  const rawItems = Array.isArray(quiz?.items) ? quiz.items.slice(0, MAX_SHARED_QUESTIONS) : [];

  const items = rawItems.map((item, idx) => {
    const clean = {
      i: idx + 1,
      q: String(item.question || "").slice(0, 600),
      o: Array.isArray(item.options)
        ? item.options.slice(0, 4).map((opt) => String(opt || "").slice(0, 220))
        : ["", "", "", ""],
      c: Number.isInteger(item.correctIndex) && item.correctIndex >= 0 && item.correctIndex <= 3
        ? item.correctIndex
        : 0,
      e: String(item.explanation || "").slice(0, 320),
      f: String(item.flashcardFront || item.question || "").slice(0, 260),
      b: String(item.flashcardBack || item.explanation || "").slice(0, 320)
    };
    if (item.assertion) clean.a = String(item.assertion).slice(0, 320);
    if (item.reason) clean.r = String(item.reason).slice(0, 320);
    return clean;
  });

  return { v: 1, t: safeTitle, m: safeMode, items };
}

/**
 * Encode a quiz into a shareable URL string.
 */
export function buildShareUrl(quiz) {
  const lz = getLzString();
  if (!lz) {
    throw new Error("Sharing library is still loading. Please try again in a moment.");
  }

  const payload = sanitizeQuizForSharing(quiz);
  if (!payload.items.length) {
    throw new Error("No questions available to share.");
  }

  const compressed = lz.compressToEncodedURIComponent(JSON.stringify(payload));
  const baseUrl = window.location.href.split("#")[0];
  return {
    url: `${baseUrl}${HASH_PREFIX}${compressed}`,
    sharedCount: payload.items.length,
    wasTruncated: Array.isArray(quiz?.items) && quiz.items.length > MAX_SHARED_QUESTIONS
  };
}

/**
 * Parse and validate a shared quiz from the current URL hash, if present.
 * Returns null if no hash is present.
 * Throws an Error with a user-friendly message if the link is corrupted/invalid.
 */
export function loadQuizFromUrlHash() {
  const hash = window.location.hash || "";
  if (!hash.startsWith(HASH_PREFIX)) {
    return null;
  }

  const lz = getLzString();
  if (!lz) {
    throw new Error("Could not decode shared quiz link because compression library failed to load.");
  }

  const compressed = hash.slice(HASH_PREFIX.length);
  if (!compressed || compressed.length < 10) {
    throw new Error("This quiz link is invalid or incomplete.");
  }

  let parsed;
  try {
    const jsonStr = lz.decompressFromEncodedURIComponent(compressed);
    if (!jsonStr) throw new Error("Empty payload");
    parsed = JSON.parse(jsonStr);
  } catch {
    throw new Error("This quiz link is invalid or incomplete.");
  }

  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.items) || parsed.items.length === 0) {
    throw new Error("This quiz link is invalid or incomplete.");
  }

  const safeMode = VALID_MODES.has(parsed.m) ? parsed.m : "mcq";
  const items = parsed.items.slice(0, MAX_SHARED_QUESTIONS).map((raw, idx) => {
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.o) || raw.o.length < 2) {
      throw new Error("This quiz link contains malformed question data.");
    }
    const correctIndex = Number.isInteger(raw.c) && raw.c >= 0 && raw.c < 4 ? raw.c : 0;
    const item = {
      id: idx + 1,
      question: String(raw.q || "").trim(),
      options: raw.o.slice(0, 4).map((opt) => String(opt || "")),
      correctIndex,
      explanation: String(raw.e || "").trim(),
      flashcardFront: String(raw.f || raw.q || "").trim(),
      flashcardBack: String(raw.b || raw.e || "").trim()
    };
    if (raw.a) item.assertion = String(raw.a);
    if (raw.r) item.reason = String(raw.r);
    return item;
  });

  return {
    title: String(parsed.t || "Shared Quiz").slice(0, 100),
    mode: safeMode,
    isShared: true,
    items
  };
}

export function clearShareHash() {
  if (window.location.hash.startsWith(HASH_PREFIX)) {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }
}

export async function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(textarea);
  return ok;
}

export function buildWhatsAppShareUrl(shareUrl, title = "NoteQuiz") {
  const message = `I just challenged you on NoteQuiz: "${title}"! Try beating my score (no login needed):\n${shareUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
