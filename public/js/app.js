/**
 * NoteQuiz Main Application Controller (ES Module)
 */

import { SAMPLE_BIOLOGY_NOTES, buildMockQuiz } from "./sampleData.js";
import { QuizPlayer } from "./quizPlayer.js";
import { FlashcardPlayer } from "./flashcardPlayer.js";
import { extractTextFromPdf, countWords } from "./pdfParser.js";
import {
  buildShareUrl,
  loadQuizFromUrlHash,
  clearShareHash,
  copyTextToClipboard,
  buildWhatsAppShareUrl
} from "./shareManager.js";
import { exportRevisionPdf } from "./pdfExporter.js";

/* ================================================================
   Constants & Storage Keys
   ================================================================ */
const STORAGE_PRO_KEY = "notequiz_pro_access_v1";
const STORAGE_USAGE_KEY = "notequiz_daily_usage_v1";

const LIMITS = {
  FREE: { daily: 3, maxWords: 1000, maxPdfPages: 3 },
  PRO: { daily: 40, maxWords: 5000, maxPdfPages: 20 }
};

const MIN_WORDS = 50;

const INFO_CONTENT = {
  about: {
    title: "About NoteQuiz",
    html: `
      <p><strong>NoteQuiz</strong> is a zero-login, AI-powered learning tool built to help students turn passive reading into active exam preparation in seconds.</p>
      <h3>Built for Students</h3>
      <p>Whether you are revising for semester exams, class tests, viva, or competitive exams (CUET, NEET, SSC, State PCS/TET), NoteQuiz creates MCQs, flashcards, and assertion-reason questions grounded strictly in <em>your</em> uploaded notes.</p>
      <ul>
        <li>No mandatory login or account creation.</li>
        <li>Your PDFs are parsed directly inside your browser and never stored on our servers.</li>
        <li>Instant feedback, explanations, active recall flashcards, and WhatsApp sharing.</li>
      </ul>
    `
  },
  "how-it-works": {
    title: "How NoteQuiz Works",
    html: `
      <h3>Step 1: Add Your Study Notes</h3>
      <p>Paste 50 to 1,000 words (up to 5,000 words with Exam Pass Pro), click <em>Try with Sample Notes</em>, or upload a typed PDF. Text is extracted locally in your browser via PDF.js.</p>
      <h3>Step 2: Configure Your Practice</h3>
      <p>Choose your mode (MCQs, Flashcards, or Assertion-Reason), question count (5, 10, or 15), difficulty (Direct or Exam-Level), and language (English, Hindi, or Hinglish).</p>
      <h3>Step 3: Practice &amp; Share</h3>
      <p>Get instant green/red validation with short explanations, retry only wrong answers, flip 3D flashcards with active recall, share quizzes on WhatsApp, or export a printable A4 revision PDF (Pro).</p>
    `
  },
  privacy: {
    title: "Privacy Policy",
    html: `
      <p>NoteQuiz respects your privacy and follows a zero-login, minimal-data design.</p>
      <h3>What Happens to Your Notes &amp; PDFs</h3>
      <ul>
        <li>Typed PDF files are processed locally inside your browser using PDF.js. The original PDF file is never uploaded to our server.</li>
        <li>Only the extracted note text you submit is sent securely to our Netlify Function to generate your quiz using Google Gemini API.</li>
        <li>Shared quiz links compress only the generated questions into the URL hash — your original notes and any Pro keys are never included.</li>
      </ul>
      <h3>Local Browser Storage</h3>
      <p>We use <code>localStorage</code> solely to track daily usage counts and store a verified Pro Access Key on your device. No account profile is created.</p>
      <h3>Advertising</h3>
      <p>Free tier pages may display non-intrusive ads. Ads are completely disabled when an active Exam Pass Pro key is verified.</p>
    `
  },
  terms: {
    title: "Terms & Conditions",
    html: `
      <p>By using NoteQuiz, you agree to the following terms:</p>
      <ul>
        <li><strong>Educational Use Only:</strong> Always cross-check critical exam answers against your official syllabus and textbooks.</li>
        <li><strong>Content Responsibility:</strong> Only paste or upload study materials you have the right to use.</li>
        <li><strong>Fair Use Limits:</strong> Free users receive 3 generations/day. Exam Pass Pro users receive a fair-use cap of 40 generations/day, resetting at midnight IST.</li>
        <li><strong>Exam Pass Keys:</strong> Pro Access Keys are time-bound (7 days or 30 days) and validated securely on the backend. Sharing keys publicly may result in revocation.</li>
        <li><strong>No OCR in MVP:</strong> Scanned images or handwritten PDFs are not supported in v1.0.</li>
      </ul>
    `
  },
  contact: {
    title: "Contact & Support",
    html: `
      <p>Need help with a quiz, Exam Pass Pro key, feedback, or bug report?</p>
      <h3>Get in Touch</h3>
      <ul>
        <li><strong>Email:</strong> support@notequiz.example (update with your live support email before launch)</li>
        <li><strong>Response Time:</strong> Typically within 24 hours during exam season.</li>
      </ul>
      <p>When contacting support about a payment or Pro key, please include your payment receipt ID so we can verify and assist quickly.</p>
    `
  }
};

/* ================================================================
   Application State
   ================================================================ */
const state = {
  config: {
    mode: "mcq",
    count: 10,
    difficulty: "direct",
    language: "english"
  },
  pro: {
    active: false,
    key: "",
    plan: "",
    expiresAt: 0
  },
  currentQuiz: null,
  lastSummary: null,
  isSharedView: false,
  isGenerating: false,
  turnstileToken: "",
  turnstileWidgetId: null
};

const runtimeConfig = window.NOTEQUIZ_CONFIG || {};

/* ================================================================
   DOM References
   ================================================================ */
const $ = (id) => document.getElementById(id);

const els = {
  headerUsagePill: $("header-usage-pill"),
  headerUsageText: $("header-usage-text"),
  mobileUsagePill: $("mobile-usage-pill"),
  mobileUsageText: $("mobile-usage-text"),
  headerUpgradeBtn: $("header-upgrade-btn"),
  headerUpgradeLabel: $("header-upgrade-label"),
  mobileUpgradeBtn: $("mobile-upgrade-btn"),
  mobileMenuBtn: $("mobile-menu-btn"),
  mobileDrawer: $("mobile-drawer"),
  adSlotTop: $("ad-slot-top"),
  adSlotBottom: $("ad-slot-bottom"),

  sharedBanner: $("shared-quiz-banner"),
  sharedBannerTitle: $("shared-quiz-title-banner"),
  exitSharedBtn: $("exit-shared-quiz-btn"),

  heroSection: $("hero-section"),
  heroSampleBtn: $("hero-sample-btn"),
  notesWorkspace: $("notes-workspace"),
  notesTextarea: $("notes-textarea"),
  sampleNotesBtn: $("sample-notes-btn"),
  clearNotesBtn: $("clear-notes-btn"),
  wordMeterFill: $("word-meter-fill"),
  wordCountText: $("word-count-text"),
  wordStatusText: $("word-status-text"),

  pdfDropzone: $("pdf-dropzone"),
  pdfFileInput: $("pdf-file-input"),
  uploadPdfBtn: $("upload-pdf-btn"),
  pdfLimitHint: $("pdf-limit-hint"),
  pdfStatusBar: $("pdf-status-bar"),
  pdfFileName: $("pdf-file-name"),
  pdfExtractStatus: $("pdf-extract-status"),

  arProBadge: $("ar-pro-badge"),
  count15Badge: $("count-15-badge"),
  turnstileContainer: $("turnstile-container"),
  generateFeedback: $("generate-feedback"),
  generateBtn: $("generate-quiz-btn"),
  generateSpinner: $("generate-spinner"),
  generateBtnText: $("generate-btn-text"),
  usageSummaryText: $("usage-summary-text"),
  resetCountdownText: $("reset-countdown-text"),
  usageNoteText: $("usage-note-text"),

  practiceSection: $("practice-section"),
  practiceModeBadge: $("practice-mode-badge"),
  practiceQuizTitle: $("practice-quiz-title"),
  switchModeInlineBtn: $("switch-mode-inline-btn"),
  backToNotesBtn: $("back-to-notes-btn"),
  quizPlayerMount: $("quiz-player-mount"),
  flashcardPlayerMount: $("flashcard-player-mount"),

  resultsSection: $("results-section"),
  resultsBadge: $("results-badge"),
  resultsTitle: $("results-title"),
  resultsSubtitle: $("results-subtitle"),
  resultsScoreRing: $("results-score-ring"),
  resultsAccuracy: $("results-accuracy"),
  metricTotal: $("metric-total"),
  metricCorrect: $("metric-correct"),
  metricIncorrect: $("metric-incorrect"),
  metricScore: $("metric-score"),
  retryWrongBtn: $("retry-wrong-btn"),
  resultsSwitchFlashcardsBtn: $("results-switch-flashcards-btn"),
  challengeFriendBtn: $("challenge-friend-btn"),
  downloadPdfBtn: $("download-pdf-btn"),
  downloadPdfLabel: $("download-pdf-label"),
  resultsSharedCta: $("results-shared-cta"),
  makeOwnQuizBtn: $("make-own-quiz-btn"),
  pdfPreviewLock: $("pdf-preview-lock"),
  pdfUnlockCtaBtn: $("pdf-unlock-cta-btn"),
  resultsRetakeAllBtn: $("results-retake-all-btn"),
  resultsNewNotesBtn: $("results-new-notes-btn"),

  upgradeModal: $("upgrade-modal"),
  upgradeModalReason: $("upgrade-modal-reason"),
  buy7DayBtn: $("buy-7day-btn"),
  buy30DayBtn: $("buy-30day-btn"),
  proKeyInput: $("pro-key-input"),
  verifyProKeyBtn: $("verify-pro-key-btn"),
  proKeyFeedback: $("pro-key-feedback"),
  proActiveStatus: $("pro-active-status"),
  proActiveText: $("pro-active-text"),
  removeProKeyBtn: $("remove-pro-key-btn"),

  shareModal: $("share-modal"),
  shareModalNote: $("share-modal-note"),
  shareUrlInput: $("share-url-input"),
  copyShareLinkBtn: $("copy-share-link-btn"),
  whatsappShareBtn: $("whatsapp-share-btn"),
  nativeShareBtn: $("native-share-btn"),

  infoModal: $("info-modal"),
  infoModalTitle: $("info-modal-title"),
  infoModalBody: $("info-modal-body"),

  toastContainer: $("toast-container")
};

/* ================================================================
   Players
   ================================================================ */
const quizPlayer = new QuizPlayer(els.quizPlayerMount, {
  onComplete: (summary) => showResults(summary)
});

const flashcardPlayer = new FlashcardPlayer(els.flashcardPlayerMount, {
  onBackToEditor: () => showEditor(),
  onStartQuiz: () => {
    if (!state.currentQuiz) return;
    const quizMode = state.currentQuiz.mode === "assertion_reason" ? "assertion_reason" : "mcq";
    launchPractice(state.currentQuiz.items, quizMode, state.currentQuiz.title);
  }
});

/* ================================================================
   IST Date & Daily Usage Limits (MVP localStorage)
   ================================================================ */
function getTodayIstDateKey() {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  return formatter.format(new Date()); // YYYY-MM-DD in IST
}

function getMsUntilMidnightIst() {
  const now = new Date();
  const istNowStr = now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
  const istNow = new Date(istNowStr);
  const istMidnight = new Date(istNow);
  istMidnight.setHours(24, 0, 0, 0);
  return Math.max(0, istMidnight.getTime() - istNow.getTime());
}

function formatCountdown(ms) {
  const totalSec = Math.floor(ms / 1000);
  const h = String(Math.floor(totalSec / 3600)).padStart(2, "0");
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function getUsageState() {
  const today = getTodayIstDateKey();
  try {
    const raw = localStorage.getItem(STORAGE_USAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.date === today && typeof parsed.count === "number") {
        return { date: today, count: Math.max(0, parsed.count) };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { date: today, count: 0 };
}

function incrementUsageCount() {
  const usage = getUsageState();
  const updated = { date: usage.date, count: usage.count + 1 };
  try {
    localStorage.setItem(STORAGE_USAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }
  updateUsageUI();
}

function getActiveLimits() {
  return state.pro.active ? LIMITS.PRO : LIMITS.FREE;
}

function updateUsageUI() {
  const usage = getUsageState();
  const limits = getActiveLimits();
  const used = usage.count;
  const remaining = Math.max(0, limits.daily - used);
  const planLabel = state.pro.active ? "Pro" : "Free";
  const pillText = `${planLabel}: ${remaining}/${limits.daily} left`;

  els.headerUsageText.textContent = pillText;
  els.mobileUsageText.textContent = pillText;

  [els.headerUsagePill, els.mobileUsagePill].forEach((pill) => {
    pill.classList.toggle("is-pro", state.pro.active);
    pill.classList.toggle("is-low", !state.pro.active && remaining === 1);
    pill.classList.toggle("is-empty", remaining === 0);
  });

  els.usageSummaryText.innerHTML = `Used <strong>${used} / ${limits.daily}</strong> today &bull; <strong>${remaining}</strong> remaining`;

  if (state.pro.active) {
    const expiryDate = new Date(state.pro.expiresAt).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
    els.usageNoteText.textContent = `Exam Pass Pro active until ${expiryDate} • Ad-free • 5,000-word limit unlocked.`;
  } else if (remaining === 0) {
    els.usageNoteText.textContent = "Daily free limit reached. Wait for midnight IST reset or unlock Exam Pass (₹29) for 40/day.";
  } else {
    els.usageNoteText.textContent = "Tip: Upgrade to Exam Pass for 40/day, 5,000-word notes, 15 questions & printable PDFs.";
  }

  updateGenerateButtonState();
}

function startCountdownTimer() {
  const tick = () => {
    const ms = getMsUntilMidnightIst();
    els.resetCountdownText.textContent = `Resets in ${formatCountdown(ms)} IST`;
  };
  tick();
  setInterval(tick, 1000);
}

/* ================================================================
   Pro Access Key Storage & Verification
   ================================================================ */
function loadSavedProKey() {
  try {
    const raw = localStorage.getItem(STORAGE_PRO_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved && saved.key && Number(saved.expiresAt) > Date.now()) {
      state.pro = {
        active: true,
        key: String(saved.key),
        plan: String(saved.plan || "Pro"),
        expiresAt: Number(saved.expiresAt)
      };
    } else {
      localStorage.removeItem(STORAGE_PRO_KEY);
    }
  } catch {
    localStorage.removeItem(STORAGE_PRO_KEY);
  }
}

function applyProUI() {
  const isPro = state.pro.active;

  // Toggle ad slots (Pro is ad-free)
  els.adSlotTop.hidden = isPro;
  els.adSlotBottom.hidden = isPro;

  // Header button label
  els.headerUpgradeLabel.textContent = isPro ? "Pro Active" : "Get Exam Pass";
  els.mobileUpgradeBtn.textContent = isPro ? "Pro Active" : "Get Exam Pass";

  // Config Pro badges
  els.arProBadge.textContent = isPro ? "Unlocked" : "Pro";
  els.arProBadge.className = isPro ? "badge badge-success" : "badge badge-pro";
  els.count15Badge.textContent = isPro ? "OK" : "PRO";

  // PDF upload hint
  els.pdfLimitHint.textContent = isPro
    ? "PDF only • Max 5 MB • Up to 20 pages (Pro) • Extracted privately in your browser"
    : "PDF only • Max 5 MB • Up to 3 pages (Free) • Extracted privately in your browser";

  // PDF export UI
  els.pdfPreviewLock.hidden = isPro || state.isSharedView;
  els.downloadPdfLabel.textContent = isPro ? "Download Revision PDF" : "Download Revision PDF (Pro)";

  // Pro key active status inside modal
  if (isPro) {
    const expiryDate = new Date(state.pro.expiresAt).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
    els.proActiveStatus.hidden = false;
    els.proActiveText.textContent = `Pro Active (${state.pro.plan}) • Valid until ${expiryDate}`;
  } else {
    els.proActiveStatus.hidden = true;
    // Revert Pro-only selections if key expired/removed
    if (state.config.mode === "assertion_reason") {
      setConfigOption("mode", "mcq");
    }
    if (state.config.count === 15) {
      setConfigOption("count", 10);
    }
  }

  updateWordCounter();
  updateUsageUI();
}

async function verifyProKey(rawKey) {
  const key = String(rawKey || "").trim().toUpperCase();
  if (!key) {
    showFeedback(els.proKeyFeedback, "Please enter a Pro Access Key.", "error");
    return;
  }

  els.verifyProKeyBtn.disabled = true;
  els.verifyProKeyBtn.textContent = "Verifying...";
  showFeedback(els.proKeyFeedback, "Checking key authenticity and expiry...", "info");

  try {
    const res = await fetch("/.netlify/functions/verify-key", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key })
    });

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      throw new Error(
        "Key verification backend is not running locally. Run `npm run netlify:dev` or deploy to Netlify with PRO_KEY_SALT configured."
      );
    }

    const data = await res.json();
    if (!res.ok || !data.valid) {
      throw new Error(data.error || "Invalid or expired Pro Access Key.");
    }

    state.pro = {
      active: true,
      key,
      plan: data.plan || "Exam Pass",
      expiresAt: Number(data.expiresAt)
    };
    localStorage.setItem(STORAGE_PRO_KEY, JSON.stringify(state.pro));
    applyProUI();
    showFeedback(els.proKeyFeedback, `Pro unlocked! ${state.pro.plan} active.`, "success");
    showToast("Exam Pass Pro unlocked successfully!", "success");
    els.proKeyInput.value = "";
  } catch (err) {
    showFeedback(els.proKeyFeedback, err.message || "Could not verify key.", "error");
  } finally {
    els.verifyProKeyBtn.disabled = false;
    els.verifyProKeyBtn.textContent = "Verify Key";
  }
}

/* ================================================================
   UI Helpers (Toasts, Feedback, Modals)
   ================================================================ */
function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast is-${type}`;
  toast.textContent = message;
  els.toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 3800);
}

function showFeedback(el, message, type = "info") {
  if (!message) {
    el.hidden = true;
    el.textContent = "";
    el.className = "inline-feedback";
    return;
  }
  el.hidden = false;
  el.textContent = message;
  el.className = `inline-feedback is-${type}`;
}

function openModal(id) {
  const modal = $(id);
  if (!modal) return;
  modal.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeModal(id) {
  const modal = $(id);
  if (!modal) return;
  modal.hidden = true;
  document.body.style.overflow = "";
}

function openUpgradeModal(reasonText) {
  if (reasonText) {
    els.upgradeModalReason.textContent = reasonText;
  }
  els.buy7DayBtn.href = runtimeConfig.paymentLink7Day || "#";
  els.buy30DayBtn.href = runtimeConfig.paymentLink30Day || "#";
  openModal("upgrade-modal");
}

function openInfoModal(key) {
  const info = INFO_CONTENT[key];
  if (!info) return;
  els.infoModalTitle.textContent = info.title;
  els.infoModalBody.innerHTML = info.html;
  openModal("info-modal");
}

/* ================================================================
   Word Counter & Notes Validation
   ================================================================ */
function updateWordCounter() {
  const words = countWords(els.notesTextarea.value);
  const { maxWords } = getActiveLimits();
  const pct = Math.min(100, Math.round((words / maxWords) * 100));

  els.wordMeterFill.style.width = `${pct}%`;
  els.wordCountText.textContent = `${words.toLocaleString("en-IN")} / ${maxWords.toLocaleString("en-IN")} words`;

  const isOver = words > maxWords;
  const isReady = words >= MIN_WORDS && !isOver;

  els.notesTextarea.classList.toggle("is-over-limit", isOver);
  els.wordMeterFill.classList.toggle("is-error", isOver);
  els.wordMeterFill.classList.toggle("is-ready", isReady);
  els.wordCountText.classList.toggle("is-error", isOver);
  els.wordStatusText.classList.toggle("is-error", isOver);
  els.wordStatusText.classList.toggle("is-ready", isReady);

  if (words === 0) {
    els.wordStatusText.textContent = `Minimum ${MIN_WORDS} words required`;
  } else if (words < MIN_WORDS) {
    els.wordStatusText.textContent = `Add ${MIN_WORDS - words} more words`;
  } else if (isOver) {
    els.wordStatusText.textContent = state.pro.active
      ? `Exceeds Pro limit by ${words - maxWords} words`
      : `Over Free limit — trim text or unlock Pro (5,000 words)`;
  } else {
    els.wordStatusText.textContent = "Ready to generate!";
  }

  updateGenerateButtonState();
}

function updateGenerateButtonState() {
  const usage = getUsageState();
  const { daily, maxWords } = getActiveLimits();
  const limitReached = usage.count >= daily;
  const words = countWords(els.notesTextarea.value);
  const isOver = words > maxWords;

  els.generateBtn.disabled = state.isGenerating || limitReached || isOver;
  els.generateSpinner.hidden = !state.isGenerating;

  if (state.isGenerating) {
    els.generateBtnText.textContent = "Generating Questions...";
  } else if (limitReached) {
    els.generateBtnText.textContent = "Daily Limit Reached";
  } else if (isOver) {
    els.generateBtnText.textContent = "Word Limit Exceeded";
  } else {
    els.generateBtnText.textContent =
      state.config.mode === "flashcard" ? "Generate Flashcards" : "Generate Quiz";
  }
}

/* ================================================================
   Configuration Controls
   ================================================================ */
function setConfigOption(group, value) {
  if (group === "mode") {
    if (value === "assertion_reason" && !state.pro.active) {
      openUpgradeModal("Assertion-Reason mode is part of Exam Pass Pro (₹29 / 7 days).");
      return;
    }
    state.config.mode = value;
    document.querySelectorAll("[data-config-mode]").forEach((btn) => {
      const active = btn.getAttribute("data-config-mode") === value;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });
  } else if (group === "count") {
    const num = Number(value);
    if (num === 15 && !state.pro.active) {
      openUpgradeModal("15-question quizzes are unlocked with Exam Pass Pro (₹29 / 7 days).");
      return;
    }
    state.config.count = num;
    document.querySelectorAll("[data-config-count]").forEach((btn) => {
      const active = Number(btn.getAttribute("data-config-count")) === num;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });
  } else if (group === "difficulty") {
    state.config.difficulty = value;
    document.querySelectorAll("[data-config-difficulty]").forEach((btn) => {
      const active = btn.getAttribute("data-config-difficulty") === value;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });
  } else if (group === "language") {
    state.config.language = value;
    document.querySelectorAll("[data-config-language]").forEach((btn) => {
      const active = btn.getAttribute("data-config-language") === value;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });
  }
  updateGenerateButtonState();
}

/* ================================================================
   PDF Upload Handling
   ================================================================ */
async function handlePdfFile(file) {
  if (!file) return;
  els.pdfStatusBar.hidden = false;
  els.pdfFileName.textContent = file.name;
  els.pdfExtractStatus.textContent = "Loading PDF extractor & reading pages...";
  els.pdfExtractStatus.className = "pdf-extract-status";

  try {
    const result = await extractTextFromPdf(file, { isPro: state.pro.active });
    els.notesTextarea.value = result.text;
    updateWordCounter();
    els.pdfExtractStatus.textContent = `Extracted ${result.wordCount.toLocaleString("en-IN")} words from ${result.extractedPages} page(s).`;
    els.pdfExtractStatus.className = "pdf-extract-status is-success";
    showToast(`Extracted ${result.wordCount} words from ${file.name}`, "success");
    showFeedback(els.generateFeedback, "", "");
  } catch (err) {
    els.pdfExtractStatus.textContent = err.message;
    els.pdfExtractStatus.className = "pdf-extract-status is-error";
    if (err.code === "PAGE_LIMIT_EXCEEDED" && !state.pro.active) {
      openUpgradeModal(err.message);
    }
    showToast(err.message, "error");
  } finally {
    els.pdfFileInput.value = "";
  }
}

/* ================================================================
   Quiz Generation (Netlify Function + Localhost Mock Fallback)
   ================================================================ */
function isLocalhost() {
  return ["localhost", "127.0.0.1"].includes(window.location.hostname);
}

async function handleGenerateQuiz() {
  const notes = els.notesTextarea.value.trim();
  const words = countWords(notes);
  const { daily, maxWords } = getActiveLimits();
  const usage = getUsageState();

  if (usage.count >= daily) {
    showFeedback(els.generateFeedback, "Daily generation limit reached. Wait until midnight IST or upgrade to Pro.", "error");
    if (!state.pro.active) openUpgradeModal("You have used all 3 free generations for today. Upgrade for 40/day!");
    return;
  }

  if (words < MIN_WORDS) {
    showFeedback(els.generateFeedback, "Please paste at least 50 words of notes for accurate questions.", "error");
    els.notesTextarea.focus();
    return;
  }

  if (words > maxWords) {
    showFeedback(
      els.generateFeedback,
      `Your notes exceed the ${maxWords.toLocaleString("en-IN")}-word limit. Please trim your text${!state.pro.active ? " or unlock Exam Pass Pro for 5,000 words." : "."}`,
      "error"
    );
    return;
  }

  state.isGenerating = true;
  updateGenerateButtonState();
  showFeedback(els.generateFeedback, "Analyzing your notes and crafting grounded questions...", "info");

  try {
    const payload = {
      notes,
      mode: state.config.mode,
      count: state.config.count,
      difficulty: state.config.difficulty,
      language: state.config.language,
      turnstileToken: state.turnstileToken || "",
      proKey: state.pro.active ? state.pro.key : undefined
    };

    let data;
    const response = await fetch("/.netlify/functions/generate-quiz", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).catch(() => null);

    const contentType = response?.headers?.get("content-type") || "";
    if (response && contentType.includes("application/json")) {
      data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to generate quiz. Please try again.");
      }
    } else if (isLocalhost() && runtimeConfig.allowMockFallbackOnLocalhost) {
      // Milestone 1 local static preview fallback when Netlify Functions aren't running
      await new Promise((r) => setTimeout(r, 650));
      data = buildMockQuiz({ mode: state.config.mode, count: state.config.count, notes });
      showToast("Preview Mode: Using mock quiz data. Run `npm run netlify:dev` for live Gemini AI.", "warning");
    } else {
      throw new Error("Quiz generation service is temporarily unavailable. Please try again.");
    }

    if (!data || !Array.isArray(data.items) || data.items.length === 0) {
      throw new Error("Received an empty quiz response. Please try again.");
    }

    state.currentQuiz = {
      title: data.title || "NoteQuiz Practice Set",
      mode: data.mode || state.config.mode,
      items: data.items,
      isMock: Boolean(data.isMock)
    };
    state.isSharedView = false;
    incrementUsageCount();
    showFeedback(els.generateFeedback, `Generated ${data.items.length} items successfully!`, "success");
    launchPractice(state.currentQuiz.items, state.currentQuiz.mode, state.currentQuiz.title);
  } catch (err) {
    showFeedback(els.generateFeedback, err.message || "Something went wrong while generating.", "error");
    showToast(err.message || "Generation failed.", "error");
  } finally {
    state.isGenerating = false;
    updateGenerateButtonState();
    resetTurnstile();
  }
}

/* ================================================================
   View Switching (Editor / Practice / Results)
   ================================================================ */
function showEditor() {
  flashcardPlayer.destroy();
  els.heroSection.hidden = false;
  els.notesWorkspace.hidden = false;
  els.practiceSection.hidden = true;
  els.resultsSection.hidden = true;
  els.sharedBanner.hidden = true;
  state.isSharedView = false;
  clearShareHash();
  applyProUI();
  els.notesWorkspace.scrollIntoView({ behavior: "smooth", block: "start" });
}

function launchPractice(items, mode, title) {
  flashcardPlayer.destroy();
  els.heroSection.hidden = true;
  els.notesWorkspace.hidden = true;
  els.resultsSection.hidden = true;
  els.practiceSection.hidden = false;

  els.practiceQuizTitle.textContent = title || "NoteQuiz Practice";
  if (mode === "flashcard") {
    els.practiceModeBadge.textContent = "Flashcards";
    els.switchModeInlineBtn.textContent = "Switch to Quiz";
    els.quizPlayerMount.hidden = true;
    els.flashcardPlayerMount.hidden = false;
    flashcardPlayer.start(items);
  } else {
    els.practiceModeBadge.textContent = mode === "assertion_reason" ? "Assertion-Reason" : "MCQ Practice";
    els.switchModeInlineBtn.textContent = "Switch to Flashcards";
    els.flashcardPlayerMount.hidden = true;
    els.quizPlayerMount.hidden = false;
    quizPlayer.start(items, mode);
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showResults(summary) {
  state.lastSummary = summary;
  els.practiceSection.hidden = true;
  els.resultsSection.hidden = false;

  els.resultsAccuracy.textContent = `${summary.accuracy}%`;
  els.resultsScoreRing.style.background = `conic-gradient(var(--color-primary) ${summary.accuracy}%, var(--color-surface-alt) 0%)`;
  els.metricTotal.textContent = String(summary.total);
  els.metricCorrect.textContent = String(summary.correct);
  els.metricIncorrect.textContent = String(summary.incorrect);
  els.metricScore.textContent = `${summary.score} / ${summary.total}`;

  if (summary.accuracy >= 80) {
    els.resultsBadge.textContent = "Excellent Score";
    els.resultsBadge.className = "badge badge-success";
    els.resultsTitle.textContent = "Exam Ready Performance!";
    els.resultsSubtitle.textContent = "You have a strong grasp of these notes. Keep revising!";
  } else if (summary.accuracy >= 50) {
    els.resultsBadge.textContent = "Good Progress";
    els.resultsBadge.className = "badge badge-primary";
    els.resultsTitle.textContent = "Solid Effort — Almost There!";
    els.resultsSubtitle.textContent = "Retry your wrong answers or flip through flashcards to lock them in.";
  } else {
    els.resultsBadge.textContent = "Keep Practicing";
    els.resultsBadge.className = "badge badge-neutral";
    els.resultsTitle.textContent = "Great Start — Time to Review!";
    els.resultsSubtitle.textContent = "Use Flashcards or Retry Wrong Answers to master these concepts.";
  }

  els.retryWrongBtn.hidden = summary.wrongItems.length === 0;
  els.retryWrongBtn.textContent = `Retry Wrong Answers Only (${summary.wrongItems.length})`;

  els.resultsSharedCta.hidden = !state.isSharedView;
  els.pdfPreviewLock.hidden = state.pro.active || state.isSharedView;

  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ================================================================
   Turnstile Integration (Optional in local dev, active in production)
   ================================================================ */
function initTurnstile() {
  const siteKey = runtimeConfig.turnstileSiteKey;
  if (!siteKey) return;

  els.turnstileContainer.hidden = false;
  const script = document.createElement("script");
  script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onNoteQuizTurnstileLoad&render=explicit";
  script.async = true;
  script.defer = true;

  window.onNoteQuizTurnstileLoad = () => {
    if (!window.turnstile) return;
    state.turnstileWidgetId = window.turnstile.render("#turnstile-container", {
      sitekey: siteKey,
      theme: "light",
      callback: (token) => {
        state.turnstileToken = token;
      },
      "expired-callback": () => {
        state.turnstileToken = "";
      }
    });
  };
  document.head.appendChild(script);
}

function resetTurnstile() {
  if (window.turnstile && state.turnstileWidgetId !== null) {
    state.turnstileToken = "";
    try {
      window.turnstile.reset(state.turnstileWidgetId);
    } catch {
      // ignore
    }
  }
}

/* ================================================================
   Sharing & PDF Export Actions
   ================================================================ */
function openShareModal() {
  if (!state.currentQuiz) {
    showToast("Generate a quiz first before sharing.", "warning");
    return;
  }
  try {
    const { url, sharedCount, wasTruncated } = buildShareUrl(state.currentQuiz);
    els.shareUrlInput.value = url;
    els.shareModalNote.textContent = wasTruncated
      ? `Shared links are capped at ${sharedCount} questions to stay compatible with WhatsApp & mobile browsers.`
      : `Share these ${sharedCount} questions on WhatsApp. Your friend can practice instantly without login or API calls.`;

    els.nativeShareBtn.hidden = !navigator.share;
    els.whatsappShareBtn.onclick = () => {
      window.open(buildWhatsAppShareUrl(url, state.currentQuiz.title), "_blank", "noopener,noreferrer");
    };
    els.nativeShareBtn.onclick = async () => {
      try {
        await navigator.share({
          title: `NoteQuiz Challenge: ${state.currentQuiz.title}`,
          text: `Can you beat my score on "${state.currentQuiz.title}"?`,
          url
        });
      } catch {
        // user cancelled
      }
    };
    openModal("share-modal");
  } catch (err) {
    showToast(err.message || "Could not create share link.", "error");
  }
}

async function handleDownloadPdf() {
  if (!state.pro.active) {
    openUpgradeModal("Printable A4 Revision PDFs are included with Exam Pass Pro (₹29 / 7 days).");
    return;
  }
  if (!state.currentQuiz) {
    showToast("No quiz loaded to export.", "warning");
    return;
  }
  try {
    els.downloadPdfBtn.disabled = true;
    els.downloadPdfLabel.textContent = "Preparing PDF...";
    await exportRevisionPdf(state.currentQuiz);
    showToast("Revision PDF downloaded!", "success");
  } catch (err) {
    showToast(err.message || "PDF export failed.", "error");
  } finally {
    els.downloadPdfBtn.disabled = false;
    els.downloadPdfLabel.textContent = state.pro.active ? "Download Revision PDF" : "Download Revision PDF (Pro)";
  }
}

/* ================================================================
   Shared URL Boot Check
   ================================================================ */
function tryLoadSharedQuizOnBoot() {
  if (!window.location.hash.startsWith("#quiz=")) return;

  // Wait briefly if lz-string script is still finishing deferred load
  const attempt = (retriesLeft = 10) => {
    if (!window.LZString && retriesLeft > 0) {
      setTimeout(() => attempt(retriesLeft - 1), 120);
      return;
    }
    try {
      const shared = loadQuizFromUrlHash();
      if (!shared) return;
      state.currentQuiz = shared;
      state.isSharedView = true;
      els.sharedBanner.hidden = false;
      els.sharedBannerTitle.textContent = `Shared Quiz: ${shared.title} (${shared.items.length} questions)`;
      launchPractice(shared.items, shared.mode, shared.title);
    } catch (err) {
      clearShareHash();
      showToast(err.message || "This quiz link is invalid or incomplete.", "error");
    }
  };
  attempt();
}

/* ================================================================
   Event Listeners
   ================================================================ */
function bindEvents() {
  // Mobile menu toggle
  els.mobileMenuBtn.addEventListener("click", () => {
    const isHidden = els.mobileDrawer.hidden;
    els.mobileDrawer.hidden = !isHidden;
    els.mobileMenuBtn.setAttribute("aria-expanded", String(isHidden));
  });

  // Upgrade modal triggers
  els.headerUpgradeBtn.addEventListener("click", () => openUpgradeModal());
  els.mobileUpgradeBtn.addEventListener("click", () => {
    els.mobileDrawer.hidden = true;
    openUpgradeModal();
  });
  els.pdfUnlockCtaBtn.addEventListener("click", () => openUpgradeModal("Unlock clean, printable A4 Revision PDFs with Exam Pass Pro."));

  // Info modal triggers
  document.querySelectorAll("[data-open-info]").forEach((btn) => {
    btn.addEventListener("click", () => {
      els.mobileDrawer.hidden = true;
      openInfoModal(btn.getAttribute("data-open-info"));
    });
  });

  // Modal close buttons & backdrop click
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close-modal")));
  });
  document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".modal-backdrop:not([hidden])").forEach((m) => closeModal(m.id));
    }
  });

  // Sample notes & Clear
  const fillSampleNotes = () => {
    els.notesTextarea.value = SAMPLE_BIOLOGY_NOTES;
    updateWordCounter();
    showFeedback(els.generateFeedback, "", "");
    els.notesWorkspace.scrollIntoView({ behavior: "smooth", block: "start" });
    showToast("Sample biology notes loaded!", "success");
  };
  els.heroSampleBtn.addEventListener("click", fillSampleNotes);
  els.sampleNotesBtn.addEventListener("click", fillSampleNotes);
  els.clearNotesBtn.addEventListener("click", () => {
    els.notesTextarea.value = "";
    els.pdfStatusBar.hidden = true;
    updateWordCounter();
    showFeedback(els.generateFeedback, "", "");
  });

  // Live word counter
  els.notesTextarea.addEventListener("input", updateWordCounter);

  // PDF upload & drag-and-drop
  els.uploadPdfBtn.addEventListener("click", () => els.pdfFileInput.click());
  els.pdfFileInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) handlePdfFile(file);
  });

  ["dragenter", "dragover"].forEach((evtName) => {
    els.pdfDropzone.addEventListener(evtName, (e) => {
      e.preventDefault();
      els.pdfDropzone.classList.add("is-dragover");
    });
  });
  ["dragleave", "drop"].forEach((evtName) => {
    els.pdfDropzone.addEventListener(evtName, (e) => {
      e.preventDefault();
      els.pdfDropzone.classList.remove("is-dragover");
    });
  });
  els.pdfDropzone.addEventListener("drop", (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) handlePdfFile(file);
  });

  // Config buttons
  document.querySelectorAll("[data-config-mode]").forEach((btn) => {
    btn.addEventListener("click", () => setConfigOption("mode", btn.getAttribute("data-config-mode")));
  });
  document.querySelectorAll("[data-config-count]").forEach((btn) => {
    btn.addEventListener("click", () => setConfigOption("count", btn.getAttribute("data-config-count")));
  });
  document.querySelectorAll("[data-config-difficulty]").forEach((btn) => {
    btn.addEventListener("click", () => setConfigOption("difficulty", btn.getAttribute("data-config-difficulty")));
  });
  document.querySelectorAll("[data-config-language]").forEach((btn) => {
    btn.addEventListener("click", () => setConfigOption("language", btn.getAttribute("data-config-language")));
  });

  // Generate button
  els.generateBtn.addEventListener("click", handleGenerateQuiz);

  // Practice actions
  els.backToNotesBtn.addEventListener("click", showEditor);
  els.exitSharedBtn.addEventListener("click", showEditor);
  els.makeOwnQuizBtn.addEventListener("click", showEditor);
  els.switchModeInlineBtn.addEventListener("click", () => {
    if (!state.currentQuiz) return;
    const isFlashcard = !els.flashcardPlayerMount.hidden;
    if (isFlashcard) {
      const targetMode = state.currentQuiz.mode === "assertion_reason" ? "assertion_reason" : "mcq";
      launchPractice(state.currentQuiz.items, targetMode, state.currentQuiz.title);
    } else {
      launchPractice(state.currentQuiz.items, "flashcard", state.currentQuiz.title);
    }
  });

  // Results actions
  els.retryWrongBtn.addEventListener("click", () => {
    if (!state.lastSummary?.wrongItems?.length || !state.currentQuiz) return;
    launchPractice(state.lastSummary.wrongItems, state.currentQuiz.mode, `${state.currentQuiz.title} (Retry Wrong)`);
  });
  els.resultsSwitchFlashcardsBtn.addEventListener("click", () => {
    if (!state.currentQuiz) return;
    launchPractice(state.currentQuiz.items, "flashcard", state.currentQuiz.title);
  });
  els.resultsRetakeAllBtn.addEventListener("click", () => {
    if (!state.currentQuiz) return;
    launchPractice(state.currentQuiz.items, state.currentQuiz.mode, state.currentQuiz.title);
  });
  els.resultsNewNotesBtn.addEventListener("click", showEditor);
  els.challengeFriendBtn.addEventListener("click", openShareModal);
  els.downloadPdfBtn.addEventListener("click", handleDownloadPdf);

  // Copy share link
  els.copyShareLinkBtn.addEventListener("click", async () => {
    try {
      await copyTextToClipboard(els.shareUrlInput.value);
      showToast("Share link copied!", "success");
    } catch {
      showToast("Could not copy automatically. Please copy the link manually.", "error");
    }
  });

  // Pro key verification
  els.verifyProKeyBtn.addEventListener("click", () => verifyProKey(els.proKeyInput.value));
  els.proKeyInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      verifyProKey(els.proKeyInput.value);
    }
  });
  els.removeProKeyBtn.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_PRO_KEY);
    state.pro = { active: false, key: "", plan: "", expiresAt: 0 };
    applyProUI();
    showFeedback(els.proKeyFeedback, "Pro key removed from this browser.", "info");
  });
}

/* ================================================================
   Initialize
   ================================================================ */
function init() {
  loadSavedProKey();
  bindEvents();
  applyProUI();
  updateWordCounter();
  startCountdownTimer();
  initTurnstile();
  tryLoadSharedQuizOnBoot();
}

init();
