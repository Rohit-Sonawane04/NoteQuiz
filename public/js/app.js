/**
 * NoteQuiz Main Application Controller (v2 — Three Pillars + Freemium)
 * Reuses all existing engines: QuizPlayer, FlashcardPlayer, pdfParser,
 * pdfExporter, shareManager, sampleData, and live Gemini Netlify Functions.
 */

import { SAMPLE_BIOLOGY_NOTES, buildMockQuiz } from "./sampleData.js";
import { QuizPlayer } from "./quizPlayer.js";
import { FlashcardPlayer } from "./flashcardPlayer.js";
import { MockExamPlayer } from "./mockExam.js";
import { extractTextFromPdf, countWords } from "./pdfParser.js";
import {
  buildShareUrl,
  loadQuizFromUrlHash,
  clearShareHash,
  copyTextToClipboard,
  buildWhatsAppShareUrl
} from "./shareManager.js";
import { exportRevisionPdf } from "./pdfExporter.js";
import {
  getSubjects,
  getSubjectById,
  addSubject,
  updateSubject,
  deleteSubject,
  addUnit,
  updateUnit,
  deleteUnit,
  addTopic,
  updateTopic,
  deleteTopic,
  toggleUnitCompleted,
  getAllMaterials,
  getMaterialsBySubject,
  addMaterial,
  renameMaterial,
  deleteMaterial,
  deleteMaterialsBySubject,
  getQuizHistory,
  saveQuizAttempt,
  getMistakes,
  recordMistakes,
  toggleMistakeReviewed,
  deleteMistake,
  addPlannerTask,
  togglePlannerTask,
  deletePlannerTask,
  getSubscription,
  getEffectivePlanConfig,
  canUseFeature,
  incrementFeatureUsage,
  activateDemoPlan,
  cancelDemoSubscription,
  getNextMonthResetDate,
  saveProfile,
  getPreferences,
  savePreferences,
  exportAllLocalData,
  clearAllStudyData
} from "./storage.js";
import {
  renderDashboardView,
  renderSubjectsView,
  renderSubjectDetailsView,
  renderAllMaterialsView,
  renderPlannerView,
  renderPracticeLauncherView,
  renderHistoryView,
  renderAnalyticsView,
  renderMistakesView,
  renderWeakTopicsView,
  renderSmartRevisionView,
  renderRecommendationsView,
  renderSubscriptionView,
  renderProfileView,
  renderSettingsView,
  renderHelpView
} from "./views.js";

const STORAGE_PRO_KEY = "notequiz_pro_access_v1";
const MIN_WORDS = 50;

const SUBJECT_EXAMPLES = {
  dsa: {
    name: "Data Structures & Algorithms",
    code: "DSA-101",
    university: "",
    course: "BSc Computer Science",
    semester: 3,
    academicYear: "",
    totalUnits: 5,
    description: "Arrays, linked lists, stacks, queues, trees, graphs, sorting, searching, and algorithm complexity."
  },
  os: {
    name: "Operating System",
    code: "OS-201",
    university: "",
    course: "BSc Computer Science",
    semester: 4,
    academicYear: "",
    totalUnits: 5,
    description: "Processes, threads, CPU scheduling, synchronization, deadlocks, memory management, and file systems."
  },
  dbms: {
    name: "Database Management System",
    code: "DBMS-301",
    university: "",
    course: "MSc Computer Science",
    semester: 1,
    academicYear: "",
    totalUnits: 5,
    description: "Database models, relational algebra, SQL, normalization, transactions, indexing, and concurrency control."
  }
};

const VIEW_TITLES = {
  dashboard: "Dashboard",
  subjects: "My Subjects",
  "subject-detail": "Subject Workspace",
  materials: "Study Materials",
  "ai-generator": "AI Study Generator",
  planner: "Study Planner",
  "subject-quiz": "Subject-wise Quiz",
  "mock-exam": "Mock Examination",
  analytics: "Performance Analytics",
  mistakes: "Smart Mistake Notebook",
  subscription: "Plans & Pricing",
  profile: "My Profile",
  settings: "Settings",
  help: "Help & Support"
};

const INFO_CONTENT = {
  about: {
    title: "About NoteQuiz",
    html: `<p><strong>NoteQuiz</strong> is an AI-powered student exam preparation platform built around <strong>PREPARE. PRACTICE. IMPROVE.</strong></p><ul><li>Organize subjects, units, topics, and typed PDFs privately.</li><li>Generate grounded MCQs, flashcards, assertion-reason sets, and timed mock exams.</li><li>Track real analytics, review mistakes, and improve weak topics.</li></ul>`
  },
  privacy: {
    title: "Privacy Policy",
    html: `<p>PDFs are processed locally inside your browser using PDF.js and stored in IndexedDB—never uploaded as files to our server. Only the text you submit for AI generation is sent to our secure Netlify Function.</p>`
  },
  terms: {
    title: "Terms & Conditions",
    html: `<p>NoteQuiz is designed for educational exam preparation. Always cross-check key answers against your syllabus. Freemium limits in this MVP are tracked locally; production deployments require backend enforcement and verified payment webhooks.</p>`
  },
  contact: {
    title: "Contact & Support",
    html: `<p>For support, feedback, or Exam Pass inquiries, reach out to <strong>support@notequiz.example</strong> (replace with your live support email before launch).</p>`
  }
};

/* ================================================================
   Application State
   ================================================================ */
const state = {
  currentView: "dashboard",
  activeSubjectId: null,
  activeSubjectTab: "overview",
  subjectFilters: { search: "", courseFilter: "", semesterFilter: "" },
  materialSearch: "",
  mistakeFilters: { search: "", subjectFilter: "" },
  config: {
    mode: "mcq",
    count: 10,
    difficulty: "direct",
    language: "english"
  },
  pro: { active: false, key: "", plan: "", expiresAt: 0 },
  currentQuiz: null,
  currentQuizMeta: {},
  lastSummary: null,
  isSharedView: false,
  isGenerating: false,
  turnstileToken: "",
  turnstileWidgetId: null,
  quizStartedAt: 0
};

const runtimeConfig = window.NOTEQUIZ_CONFIG || {};
const $ = (id) => document.getElementById(id);

const els = {
  landingPage: $("landing-page"),
  appShell: $("app-shell"),
  sidebar: $("app-sidebar"),
  sidebarBackdrop: $("sidebar-backdrop"),
  sidebarToggleBtn: $("sidebar-toggle-btn"),
  sidebarCloseBtn: $("sidebar-close-btn"),
  sidebarPlanName: $("sidebar-plan-name"),
  sidebarPlanBadge: $("sidebar-plan-badge"),
  sidebarPlanMeta: $("sidebar-plan-meta"),
  topbarTitle: $("topbar-title"),
  headerUsagePill: $("header-usage-pill"),
  headerUsageText: $("header-usage-text"),
  headerUpgradeBtn: $("header-upgrade-btn"),
  headerUpgradeLabel: $("header-upgrade-label"),

  sharedBanner: $("shared-quiz-banner"),
  sharedBannerTitle: $("shared-quiz-title-banner"),
  exitSharedBtn: $("exit-shared-quiz-btn"),

  dynamicMount: $("dynamic-view-mount"),
  aiGenSection: $("ai-generator-section"),
  genSubjectLink: $("gen-subject-link"),
  notesTextarea: $("notes-textarea"),
  heroSampleBtn: $("hero-sample-btn"),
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
  mockExamMount: $("mock-exam-mount"),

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
  resultsExtraMeta: $("results-extra-meta"),
  retryWrongBtn: $("retry-wrong-btn"),
  resultsSwitchFlashcardsBtn: $("results-switch-flashcards-btn"),
  challengeFriendBtn: $("challenge-friend-btn"),
  downloadPdfBtn: $("download-pdf-btn"),
  downloadPdfLabel: $("download-pdf-label"),
  resultsSharedCta: $("results-shared-cta"),
  makeOwnQuizBtn: $("make-own-quiz-btn"),
  resultsRetakeAllBtn: $("results-retake-all-btn"),

  subjectModal: $("subject-modal"),
  subjectModalTitle: $("subject-modal-title"),
  subjectForm: $("subject-form"),
  subjectFormError: $("subject-form-error"),

  materialModalTitle: $("material-modal-title"),
  materialModalMeta: $("material-modal-meta"),
  materialModalContent: $("material-modal-content"),

  upgradeModalReason: $("upgrade-modal-reason"),
  proKeyInput: $("pro-key-input"),
  verifyProKeyBtn: $("verify-pro-key-btn"),
  proKeyFeedback: $("pro-key-feedback"),
  proActiveStatus: $("pro-active-status"),
  proActiveText: $("pro-active-text"),
  removeProKeyBtn: $("remove-pro-key-btn"),
  modalGoPlansBtn: $("modal-go-plans-btn"),

  shareModalNote: $("share-modal-note"),
  shareUrlInput: $("share-url-input"),
  copyShareLinkBtn: $("copy-share-link-btn"),
  whatsappShareBtn: $("whatsapp-share-btn"),
  nativeShareBtn: $("native-share-btn"),

  infoModalTitle: $("info-modal-title"),
  infoModalBody: $("info-modal-body"),
  toastContainer: $("toast-container")
};

/* ================================================================
   Reusable Players (Quiz, Flashcards, Mock Exam)
   ================================================================ */
const quizPlayer = new QuizPlayer(els.quizPlayerMount, {
  onComplete: (summary) => {
    const timeTakenSec = Math.max(1, Math.round((Date.now() - state.quizStartedAt) / 1000));
    handleQuizCompleted({
      ...summary,
      timeTakenSec,
      items: quizPlayer.items,
      answers: quizPlayer.answers
    });
  }
});

const flashcardPlayer = new FlashcardPlayer(els.flashcardPlayerMount, {
  onBackToEditor: () => navigate("ai-generator"),
  onStartQuiz: () => {
    if (!state.currentQuiz) return;
    const mode = state.currentQuiz.mode === "assertion_reason" ? "assertion_reason" : "mcq";
    launchPractice(state.currentQuiz.items, mode, state.currentQuiz.title, state.currentQuizMeta);
  }
});

const mockExamPlayer = new MockExamPlayer(els.mockExamMount, {
  onSubmit: (summary) => handleQuizCompleted({ ...summary, isMockExam: true }),
  onExit: () => navigate("mock-exam")
});

/* ================================================================
   Helpers
   ================================================================ */
function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast is-${type}`;
  toast.textContent = message;
  els.toastContainer.appendChild(toast);
  setTimeout(() => toast.remove(), 3800);
}

function showFeedback(el, message, type = "info") {
  if (!el) return;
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
  const m = $(id);
  if (!m) return;
  m.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeModal(id) {
  const m = $(id);
  if (!m) return;
  m.hidden = true;
  document.body.style.overflow = "";
}

function isLocalhost() {
  return ["localhost", "127.0.0.1"].includes(window.location.hostname);
}

function closeMobileSidebar() {
  els.sidebar.classList.remove("is-open");
  els.sidebarBackdrop.hidden = true;
}

/* ================================================================
   Plan & Usage UI Synchronization
   ================================================================ */
function loadSavedProKey() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_PRO_KEY) || "null");
    if (saved && saved.key && Number(saved.expiresAt) > Date.now()) {
      state.pro = {
        active: true,
        key: String(saved.key),
        plan: String(saved.plan || "Pro"),
        expiresAt: Number(saved.expiresAt)
      };
    } else if (saved) {
      localStorage.removeItem(STORAGE_PRO_KEY);
    }
  } catch {
    localStorage.removeItem(STORAGE_PRO_KEY);
  }
}

function syncPlanUI() {
  const sub = getSubscription();
  const plan = getEffectivePlanConfig();
  const aiInfo = canUseFeature("aiQuiz");

  els.sidebarPlanName.textContent = plan.name;
  els.sidebarPlanBadge.textContent = plan.price ? `${plan.currency}${plan.price}/mo` : "₹0";
  els.sidebarPlanMeta.textContent = `${aiInfo.remaining}/${aiInfo.limit} AI quiz gens left`;

  const pillText = `${plan.name.replace("NoteQuiz ", "")}: ${aiInfo.remaining}/${aiInfo.limit} left`;
  els.headerUsageText.textContent = pillText;
  els.headerUsagePill.classList.toggle("is-pro", plan.id !== "free");
  els.headerUsagePill.classList.toggle("is-empty", aiInfo.remaining === 0);

  els.headerUpgradeLabel.textContent = plan.id === "free" ? "Plans & Pricing" : plan.name;

  els.arProBadge.textContent = plan.limits.assertionReason ? "Unlocked" : "Plus/Pro";
  els.arProBadge.className = plan.limits.assertionReason ? "badge badge-success" : "badge badge-pro";
  els.count15Badge.textContent = plan.limits.maxQuestions >= 15 ? "OK" : "PRO";

  els.pdfLimitHint.textContent = `PDF only • Max 5 MB • Up to ${plan.limits.maxPdfPages} pages • Extracted privately in your browser`;

  els.usageSummaryText.innerHTML = `Used <strong>${aiInfo.used} / ${aiInfo.limit}</strong> this month &bull; <strong>${aiInfo.remaining}</strong> remaining`;
  els.resetCountdownText.textContent = `Resets ${getNextMonthResetDate()}`;

  if (state.pro.active) {
    const exp = new Date(state.pro.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    els.proActiveStatus.hidden = false;
    els.proActiveText.textContent = `Signed Pro Key Active (${state.pro.plan}) • Valid until ${exp}`;
  } else {
    els.proActiveStatus.hidden = true;
  }

  // Populate subject selector inside AI Generator
  const subjects = getSubjects();
  const prevVal = els.genSubjectLink.value;
  els.genSubjectLink.innerHTML =
    `<option value="">General Notes (No Subject)</option>` +
    subjects.map((s) => `<option value="${s.id}">${s.name} (Sem ${s.semester})</option>`).join("");
  if (prevVal && subjects.some((s) => s.id === prevVal)) {
    els.genSubjectLink.value = prevVal;
  }

  updateWordCounter();
  updateGenerateButtonState();
}

function promptUpgrade(message) {
  els.upgradeModalReason.textContent = message;
  openModal("upgrade-modal");
}

/* ================================================================
   Navigation & View Rendering
   ================================================================ */
async function navigate(viewName, options = {}) {
  closeMobileSidebar();
  flashcardPlayer.destroy();
  mockExamPlayer.destroy();

  if (els.landingPage) els.landingPage.hidden = true;
  if (els.appShell) els.appShell.hidden = false;

  state.currentView = viewName;
  if (window.history?.replaceState) {
    window.history.replaceState(null, "", `#${viewName}`);
  }

  if (options.subjectId) state.activeSubjectId = options.subjectId;
  if (options.tab) state.activeSubjectTab = options.tab;

  // Hide all main sections first
  els.dynamicMount.innerHTML = "";
  els.dynamicMount.hidden = true;
  els.aiGenSection.hidden = true;
  els.practiceSection.hidden = true;
  els.resultsSection.hidden = true;

  // Update active sidebar link
  document.querySelectorAll(".sidebar-link").forEach((btn) => {
    const nav = btn.getAttribute("data-nav");
    const active =
      nav === state.currentView ||
      (state.currentView === "subject-detail" && nav === "subjects");
    btn.classList.toggle("is-active", active);
  });

  els.topbarTitle.textContent = VIEW_TITLES[state.currentView] || "NoteQuiz";
  syncPlanUI();

  if (state.currentView === "ai-generator") {
    els.aiGenSection.hidden = false;
    if (options.prefillNotes !== undefined) {
      els.notesTextarea.value = options.prefillNotes;
      updateWordCounter();
    }
    if (options.subjectId && els.genSubjectLink) {
      els.genSubjectLink.value = options.subjectId;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  els.dynamicMount.hidden = false;

  switch (state.currentView) {
    case "dashboard": {
      const mats = await getAllMaterials().catch(() => []);
      els.dynamicMount.innerHTML = renderDashboardView(mats.length);
      break;
    }
    case "subjects":
      els.dynamicMount.innerHTML = renderSubjectsView(state.subjectFilters);
      break;
    case "subject-detail": {
      const sub = getSubjectById(state.activeSubjectId);
      if (!sub) return navigate("subjects");
      const mats = await getMaterialsBySubject(sub.id).catch(() => []);
      els.dynamicMount.innerHTML = renderSubjectDetailsView(sub, state.activeSubjectTab, mats);
      break;
    }
    case "materials": {
      const mats = await getAllMaterials().catch(() => []);
      els.dynamicMount.innerHTML = renderAllMaterialsView(mats, state.materialSearch);
      break;
    }
    case "planner":
      els.dynamicMount.innerHTML = renderPlannerView();
      break;
    case "subject-quiz":
    case "mock-exam":
      els.dynamicMount.innerHTML = renderPracticeLauncherView(state.currentView);
      bindPracticeLauncherEvents();
      break;
    case "analytics":
      els.dynamicMount.innerHTML = renderAnalyticsView();
      break;
    case "mistakes":
      els.dynamicMount.innerHTML = renderMistakesView(state.mistakeFilters);
      break;
    case "subscription":
      els.dynamicMount.innerHTML = renderSubscriptionView();
      break;
    case "profile":
      els.dynamicMount.innerHTML = renderProfileView();
      break;
    case "settings":
      els.dynamicMount.innerHTML = renderSettingsView();
      break;
    case "help":
      els.dynamicMount.innerHTML = renderHelpView();
      break;
    default:
      els.dynamicMount.innerHTML = renderDashboardView(0);
  }

  bindDynamicViewEvents();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ================================================================
   Word Counter & AI Config
   ================================================================ */
function updateWordCounter() {
  const words = countWords(els.notesTextarea.value);
  const plan = getEffectivePlanConfig();
  const maxWords = plan.limits.maxWords;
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

  if (words === 0) els.wordStatusText.textContent = `Minimum ${MIN_WORDS} words required`;
  else if (words < MIN_WORDS) els.wordStatusText.textContent = `Add ${MIN_WORDS - words} more words`;
  else if (isOver) els.wordStatusText.textContent = `Over ${plan.name} limit — trim text or upgrade`;
  else els.wordStatusText.textContent = "Ready to generate!";

  updateGenerateButtonState();
}

function updateGenerateButtonState() {
  const aiInfo = canUseFeature("aiQuiz");
  const plan = getEffectivePlanConfig();
  const words = countWords(els.notesTextarea.value);
  const isOver = words > plan.limits.maxWords;

  els.generateBtn.disabled = state.isGenerating || !aiInfo.allowed || isOver;
  els.generateSpinner.hidden = !state.isGenerating;

  if (state.isGenerating) els.generateBtnText.textContent = "Generating Questions...";
  else if (!aiInfo.allowed) els.generateBtnText.textContent = "Monthly Free Limit Reached";
  else if (isOver) els.generateBtnText.textContent = "Word Limit Exceeded";
  else els.generateBtnText.textContent = state.config.mode === "flashcard" ? "Generate Flashcards" : "Generate Quiz";
}

function setConfigOption(group, value) {
  const plan = getEffectivePlanConfig();
  if (group === "mode") {
    if (value === "assertion_reason" && !plan.limits.assertionReason) {
      promptUpgrade("Assertion-Reason mode is included in NoteQuiz Plus (₹99/mo) and Pro (₹199/mo).");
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
    if (num > plan.limits.maxQuestions) {
      promptUpgrade("15-question quizzes are included in NoteQuiz Plus (₹99/mo) and Pro (₹199/mo).");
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
   AI Quiz Generation (Reuses live Gemini endpoint + mock fallback)
   ================================================================ */
async function requestQuizData({ notes, mode, count, difficulty, language }) {
  const payload = {
    notes,
    mode,
    count,
    difficulty,
    language,
    turnstileToken: state.turnstileToken || "",
    proKey: state.pro.active ? state.pro.key : undefined
  };

  const response = await fetch("/.netlify/functions/generate-quiz", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  }).catch(() => null);

  const contentType = response?.headers?.get("content-type") || "";
  if (response && contentType.includes("application/json")) {
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Failed to generate quiz.");
    return data;
  }

  if (isLocalhost() && runtimeConfig.allowMockFallbackOnLocalhost) {
    await new Promise((r) => setTimeout(r, 500));
    showToast("Using local preview mock data. Run `npm start` with .env for live Gemini AI.", "warning");
    return buildMockQuiz({ mode, count, notes });
  }

  throw new Error("Quiz generation service is temporarily unavailable.");
}

async function handleGenerateFromEditor() {
  const aiInfo = canUseFeature("aiQuiz");
  if (!aiInfo.allowed) {
    promptUpgrade(`You used all ${aiInfo.limit} free monthly AI quiz generations. Upgrade to NoteQuiz Plus for 25/month!`);
    return;
  }

  const notes = els.notesTextarea.value.trim();
  const words = countWords(notes);
  const plan = getEffectivePlanConfig();
  if (words < MIN_WORDS) {
    showFeedback(els.generateFeedback, "Please paste at least 50 words of notes for accurate questions.", "error");
    return;
  }
  if (words > plan.limits.maxWords) {
    showFeedback(els.generateFeedback, `Notes exceed your ${plan.limits.maxWords.toLocaleString("en-IN")}-word limit.`, "error");
    return;
  }

  state.isGenerating = true;
  updateGenerateButtonState();
  showFeedback(els.generateFeedback, "Analyzing your notes with AI...", "info");

  try {
    const data = await requestQuizData({
      notes,
      mode: state.config.mode,
      count: state.config.count,
      difficulty: state.config.difficulty,
      language: state.config.language
    });

    incrementFeatureUsage("aiQuiz", 1);
    const linkedSubject = getSubjectById(els.genSubjectLink.value);
    const meta = {
      subjectId: linkedSubject?.id || "",
      subjectName: linkedSubject?.name || "General Notes",
      title: data.title || "NoteQuiz Practice Set"
    };
    state.currentQuiz = { title: meta.title, mode: data.mode || state.config.mode, items: data.items };
    state.currentQuizMeta = meta;
    state.isSharedView = false;
    syncPlanUI();
    launchPractice(state.currentQuiz.items, state.currentQuiz.mode, meta.title, meta);
  } catch (err) {
    showFeedback(els.generateFeedback, err.message || "Generation failed.", "error");
    showToast(err.message || "Generation failed.", "error");
  } finally {
    state.isGenerating = false;
    updateGenerateButtonState();
  }
}

/* ================================================================
   Practice & Results Lifecycle (Saves History & Mistakes!)
   ================================================================ */
function launchPractice(items, mode, title, meta = {}, mockOptions = null) {
  flashcardPlayer.destroy();
  mockExamPlayer.destroy();
  els.dynamicMount.hidden = true;
  els.aiGenSection.hidden = true;
  els.resultsSection.hidden = true;
  els.practiceSection.hidden = false;

  state.currentQuiz = { title, mode, items };
  state.currentQuizMeta = { ...meta, title };
  state.quizStartedAt = Date.now();

  els.practiceQuizTitle.textContent = title || "NoteQuiz Practice";
  els.quizPlayerMount.hidden = true;
  els.flashcardPlayerMount.hidden = true;
  els.mockExamMount.hidden = true;

  if (mode === "mock") {
    els.practiceModeBadge.textContent = "Mock Exam";
    els.switchModeInlineBtn.hidden = true;
    els.mockExamMount.hidden = false;
    mockExamPlayer.start({
      items,
      durationMinutes: mockOptions?.durationMinutes || 10,
      meta: state.currentQuizMeta
    });
  } else if (mode === "flashcard") {
    els.practiceModeBadge.textContent = "Flashcards";
    els.switchModeInlineBtn.hidden = false;
    els.switchModeInlineBtn.textContent = "Switch to Quiz";
    els.flashcardPlayerMount.hidden = false;
    flashcardPlayer.start(items);
  } else {
    els.practiceModeBadge.textContent = mode === "assertion_reason" ? "Assertion-Reason" : "MCQ Practice";
    els.switchModeInlineBtn.hidden = false;
    els.switchModeInlineBtn.textContent = "Switch to Flashcards";
    els.quizPlayerMount.hidden = false;
    quizPlayer.start(items, mode);
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function handleQuizCompleted(summary) {
  state.lastSummary = summary;

  // Save real quiz attempt & record mistakes (unless shared guest view without ownership)
  if (!state.isSharedView && summary.total > 0) {
    saveQuizAttempt({
      title: state.currentQuizMeta.title || state.currentQuiz?.title || "NoteQuiz Practice",
      mode: summary.isMockExam ? "mock" : state.currentQuiz?.mode || "mcq",
      subjectId: state.currentQuizMeta.subjectId || "",
      subjectName: state.currentQuizMeta.subjectName || "General Notes",
      unitTitle: state.currentQuizMeta.unitTitle || "",
      topicTitle: state.currentQuizMeta.topicTitle || "",
      total: summary.total,
      correct: summary.correct,
      incorrect: summary.incorrect,
      unattempted: summary.unattempted || 0,
      score: summary.score,
      accuracy: summary.accuracy,
      timeTakenSec: summary.timeTakenSec || 0,
      items: summary.items || [],
      answers: summary.answers || {}
    });

    // Collect wrong / unattempted questions into Smart Mistake Notebook
    const wrongForNotebook = [];
    if (Array.isArray(summary.wrongEntries)) {
      summary.wrongEntries.forEach((w) => wrongForNotebook.push(w));
    } else if (Array.isArray(summary.items)) {
      summary.items.forEach((item, idx) => {
        const sel = summary.answers?.[idx];
        if (sel !== item.correctIndex) {
          wrongForNotebook.push({
            ...item,
            selectedIndex: typeof sel === "number" ? sel : -1,
            selectedAnswer: typeof sel === "number" ? (item.options || [])[sel] : "Unattempted",
            correctAnswer: (item.options || [])[item.correctIndex] || ""
          });
        }
      });
    }

    if (wrongForNotebook.length) {
      const added = recordMistakes(
        wrongForNotebook.map((w) => ({
          ...w,
          subjectId: state.currentQuizMeta.subjectId || "",
          subjectName: state.currentQuizMeta.subjectName || "General Notes",
          unitTitle: state.currentQuizMeta.unitTitle || "",
          topicTitle: state.currentQuizMeta.topicTitle || ""
        }))
      );
      if (added > 0) {
        showToast(`${added} mistake(s) saved to Smart Mistake Notebook.`, "info");
      }
    }
  }

  // Show Results Screen
  els.practiceSection.hidden = true;
  els.resultsSection.hidden = false;

  els.resultsAccuracy.textContent = `${summary.accuracy}%`;
  els.resultsScoreRing.style.background = `conic-gradient(var(--color-primary) ${summary.accuracy}%, var(--color-surface-alt) 0%)`;
  els.metricTotal.textContent = String(summary.total);
  els.metricCorrect.textContent = String(summary.correct);
  els.metricIncorrect.textContent = String(summary.incorrect);
  els.metricScore.textContent = `${summary.score} / ${summary.total}`;

  const extraParts = [];
  if (summary.unattempted) extraParts.push(`Unattempted: ${summary.unattempted}`);
  if (summary.timeTakenSec) extraParts.push(`Time taken: ${Math.floor(summary.timeTakenSec / 60)}m ${summary.timeTakenSec % 60}s`);
  if (summary.autoSubmitted) extraParts.push("Auto-submitted when timer expired");
  els.resultsExtraMeta.textContent = extraParts.join(" • ");

  els.resultsBadge.textContent = summary.accuracy >= 80 ? "Excellent Score" : summary.accuracy >= 50 ? "Good Progress" : "Keep Practicing";
  els.resultsBadge.className = summary.accuracy >= 80 ? "badge badge-success" : summary.accuracy >= 50 ? "badge badge-primary" : "badge badge-neutral";
  els.resultsTitle.textContent = summary.accuracy >= 80 ? "Exam Ready Performance!" : summary.accuracy >= 50 ? "Solid Effort!" : "Time to Review!";
  els.resultsSubtitle.textContent = `Saved to Quiz History under ${state.currentQuizMeta.subjectName || "General Notes"}.`;

  const wrongItems = summary.wrongItems || (summary.wrongEntries || []);
  els.retryWrongBtn.hidden = wrongItems.length === 0;
  els.retryWrongBtn.textContent = `Retry Wrong Answers Only (${wrongItems.length})`;
  els.resultsSharedCta.hidden = !state.isSharedView;

  syncPlanUI();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ================================================================
   Dynamic View Event Wiring
   ================================================================ */
function openSubjectModal(editSubject = null) {
  showFeedback(els.subjectFormError, "", "");
  els.subjectModalTitle.textContent = editSubject?.id ? "Edit Subject" : "Add New Subject";
  $("sub-edit-id").value = editSubject?.id || "";
  $("sub-name").value = editSubject?.name || "";
  $("sub-code").value = editSubject?.code || "";
  $("sub-university").value = editSubject?.university || "";
  $("sub-course").value = editSubject?.course || "MSc Computer Science";
  $("sub-semester").value = String(editSubject?.semester || 1);
  $("sub-year").value = editSubject?.academicYear || "";
  $("sub-total-units").value = String(editSubject?.totalUnits || 5);
  $("sub-desc").value = editSubject?.description || "";
  openModal("subject-modal");
}

function bindPracticeLauncherEvents() {
  const subSel = $("prac-subject-select");
  const unitSel = $("prac-unit-select");
  if (!subSel || !unitSel) return;

  const populateUnits = () => {
    const sub = getSubjectById(subSel.value);
    if (!sub) {
      unitSel.innerHTML = `<option value="">All units / General</option>`;
      return;
    }
    const opts = [`<option value="">All units in ${sub.name}</option>`];
    (sub.units || []).forEach((u, i) => {
      opts.push(`<option value="unit:${u.id}">Unit ${i + 1}: ${u.title}</option>`);
      (u.topics || []).forEach((t) => {
        opts.push(`<option value="topic:${u.id}:${t.id}">↳ ${t.title}</option>`);
      });
    });
    unitSel.innerHTML = opts.join("");
  };
  subSel.addEventListener("change", populateUnits);
  populateUnits();

  $("start-practice-launcher-btn")?.addEventListener("click", async () => {
    const launchType = $("start-practice-launcher-btn").getAttribute("data-launch-type");
    const isMock = launchType === "mock-exam";
    const featureKey = isMock ? "mockTests" : "aiQuiz";
    const limitCheck = canUseFeature(featureKey);
    if (!limitCheck.allowed) {
      promptUpgrade(
        `Your free monthly allowance (${limitCheck.limit}) for ${isMock ? "Mock Examinations" : "AI Quizzes"} is exhausted. Upgrade to continue!`
      );
      return;
    }

    const sub = getSubjectById(subSel.value);
    const count = Number($("prac-count-select").value) || 10;
    const difficulty = $("prac-difficulty-select").value || "direct";
    const mode = isMock ? "mcq" : $("prac-type-select")?.value || "mcq";
    const plan = getEffectivePlanConfig();

    if (mode === "assertion_reason" && !plan.limits.assertionReason) {
      promptUpgrade("Assertion-Reason mode requires NoteQuiz Plus or Pro.");
      return;
    }
    if (count > plan.limits.maxQuestions) {
      promptUpgrade("15-question quizzes require NoteQuiz Plus or Pro.");
      return;
    }

    let unitTitle = "";
    let topicTitle = "";
    const focusVal = unitSel.value;
    if (sub && focusVal.startsWith("unit:")) {
      const u = (sub.units || []).find((x) => x.id === focusVal.slice(5));
      if (u) unitTitle = u.title;
    } else if (sub && focusVal.startsWith("topic:")) {
      const [, uId, tId] = focusVal.split(":");
      const u = (sub.units || []).find((x) => x.id === uId);
      const t = (u?.topics || []).find((x) => x.id === tId);
      if (u) unitTitle = u.title;
      if (t) topicTitle = t.title;
    }

    let notes = $("prac-notes-input").value.trim();
    if (!notes && sub) {
      const mats = await getMaterialsBySubject(sub.id).catch(() => []);
      notes = mats.map((m) => m.extractedText).filter(Boolean).join("\n\n").slice(0, 8000);
    }
    if (countWords(notes) < MIN_WORDS) {
      const contextPrefix = sub
        ? `Subject: ${sub.name}. ${unitTitle ? `Unit: ${unitTitle}.` : ""} ${topicTitle ? `Topic: ${topicTitle}.` : ""}\n\n`
        : "";
      notes = contextPrefix + SAMPLE_BIOLOGY_NOTES;
      showToast("No saved notes with 50+ words found — using sample notes for this practice preview.", "info");
    }

    const btn = $("start-practice-launcher-btn");
    btn.disabled = true;
    btn.textContent = "Generating...";
    try {
      const data = await requestQuizData({
        notes,
        mode,
        count,
        difficulty,
        language: getPreferences().defaultLanguage || "english"
      });
      incrementFeatureUsage(featureKey, 1);
      const durationMinutes = Number($("prac-duration-select")?.value) || 10;
      const meta = {
        subjectId: sub?.id || "",
        subjectName: sub?.name || "General Notes",
        unitTitle,
        topicTitle,
        title: topicTitle ? `${topicTitle} Quiz` : data.title || `${sub?.name || "NoteQuiz"} Practice`
      };
      launchPractice(data.items, isMock ? "mock" : mode, meta.title, meta, { durationMinutes });
    } catch (err) {
      showToast(err.message || "Could not start quiz.", "error");
    } finally {
      btn.disabled = false;
      btn.textContent = isMock ? "Start Timed Mock Exam" : "Generate & Start Quiz";
    }
  });
}

function bindDynamicViewEvents() {
  const root = els.dynamicMount;

  // Global navigation inside dynamic views
  root.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", () => navigate(el.getAttribute("data-nav")));
  });

  // Subjects list
  root.querySelector("#add-subject-btn")?.addEventListener("click", () => openSubjectModal());
  root.querySelector("#empty-add-subject-btn")?.addEventListener("click", () => openSubjectModal());
  root.querySelectorAll("[data-example-subject]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const example = SUBJECT_EXAMPLES[btn.getAttribute("data-example-subject")];
      if (example) openSubjectModal(example);
    });
  });
  root.querySelector("#subject-search-input")?.addEventListener("input", (e) => {
    state.subjectFilters.search = e.target.value;
    navigate("subjects");
  });
  root.querySelector("#subject-course-filter")?.addEventListener("change", (e) => {
    state.subjectFilters.courseFilter = e.target.value;
    navigate("subjects");
  });
  root.querySelector("#subject-sem-filter")?.addEventListener("change", (e) => {
    state.subjectFilters.semesterFilter = e.target.value;
    navigate("subjects");
  });

  root.querySelectorAll("[data-open-subject]").forEach((btn) => {
    btn.addEventListener("click", () =>
      navigate("subject-detail", { subjectId: btn.getAttribute("data-open-subject"), tab: "overview" })
    );
  });
  root.querySelectorAll("[data-edit-subject]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sub = getSubjectById(btn.getAttribute("data-edit-subject"));
      if (sub) openSubjectModal(sub);
    });
  });
  root.querySelectorAll("[data-delete-subject]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-delete-subject");
      const sub = getSubjectById(id);
      if (!sub || !confirm(`Delete "${sub.name}" and its units/materials?`)) return;
      deleteSubject(id);
      await deleteMaterialsBySubject(id).catch(() => {});
      showToast("Subject deleted.", "info");
      navigate("subjects");
    });
  });

  // Subject Detail tabs & Units/Topics CRUD
  root.querySelectorAll("[data-subject-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeSubjectTab = btn.getAttribute("data-subject-tab");
      navigate("subject-detail", { subjectId: state.activeSubjectId, tab: state.activeSubjectTab });
    });
  });

  root.querySelector("#add-unit-btn")?.addEventListener("click", () => {
    const val = root.querySelector("#new-unit-input")?.value.trim();
    if (!val) return showToast("Enter a unit name first.", "warning");
    addUnit(state.activeSubjectId, val);
    showToast("Unit added!", "success");
    navigate("subject-detail");
  });
  root.querySelectorAll("[data-toggle-unit]").forEach((cb) => {
    cb.addEventListener("change", () => {
      toggleUnitCompleted(state.activeSubjectId, cb.getAttribute("data-toggle-unit"), cb.checked);
      navigate("subject-detail");
    });
  });
  root.querySelectorAll("[data-edit-unit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const uId = btn.getAttribute("data-edit-unit");
      const sub = getSubjectById(state.activeSubjectId);
      const u = sub?.units?.find((x) => x.id === uId);
      const next = prompt("Edit unit name:", u?.title || "");
      if (next && next.trim()) {
        updateUnit(state.activeSubjectId, uId, next.trim());
        navigate("subject-detail");
      }
    });
  });
  root.querySelectorAll("[data-delete-unit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!confirm("Delete this unit and its topics?")) return;
      deleteUnit(state.activeSubjectId, btn.getAttribute("data-delete-unit"));
      navigate("subject-detail");
    });
  });
  root.querySelectorAll("[data-add-topic-btn]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const uId = btn.getAttribute("data-add-topic-btn");
      const input = root.querySelector(`[data-new-topic-input="${uId}"]`);
      const val = input?.value.trim();
      if (!val) return showToast("Enter a topic name.", "warning");
      addTopic(state.activeSubjectId, uId, val);
      navigate("subject-detail");
    });
  });
  root.querySelectorAll("[data-toggle-topic]").forEach((cb) => {
    cb.addEventListener("change", () => {
      updateTopic(state.activeSubjectId, cb.getAttribute("data-unit-id"), cb.getAttribute("data-toggle-topic"), {
        completed: cb.checked
      });
      navigate("subject-detail");
    });
  });
  root.querySelectorAll("[data-edit-topic]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const uId = btn.getAttribute("data-unit-id");
      const tId = btn.getAttribute("data-edit-topic");
      const sub = getSubjectById(state.activeSubjectId);
      const t = sub?.units?.find((u) => u.id === uId)?.topics?.find((x) => x.id === tId);
      const next = prompt("Edit topic name:", t?.title || "");
      if (next && next.trim()) {
        updateTopic(state.activeSubjectId, uId, tId, { title: next.trim() });
        navigate("subject-detail");
      }
    });
  });
  root.querySelectorAll("[data-delete-topic]").forEach((btn) => {
    btn.addEventListener("click", () => {
      deleteTopic(state.activeSubjectId, btn.getAttribute("data-unit-id"), btn.getAttribute("data-delete-topic"));
      navigate("subject-detail");
    });
  });
  root.querySelectorAll("[data-quiz-topic]").forEach((btn) => {
    btn.addEventListener("click", () => {
      navigate("subject-quiz");
      const subSel = $("prac-subject-select");
      if (subSel) {
        subSel.value = state.activeSubjectId;
        subSel.dispatchEvent(new Event("change"));
      }
    });
  });

  // Study Materials inside Subject Details & Materials Hub
  root.querySelector("#save-text-material-btn")?.addEventListener("click", async () => {
    const title = root.querySelector("#mat-title-input")?.value.trim();
    const text = root.querySelector("#mat-text-input")?.value.trim();
    const unitId = root.querySelector("#mat-unit-select")?.value || "";
    if (!title || !text) return showToast("Please provide both a title and text notes.", "warning");
    await addMaterial({
      subjectId: state.activeSubjectId,
      unitId,
      title,
      type: "text",
      wordCount: countWords(text),
      extractedText: text
    });
    showToast("Study note saved privately in IndexedDB!", "success");
    navigate("subject-detail", { tab: "materials" });
  });

  root.querySelector("#upload-subject-pdf-btn")?.addEventListener("click", () => {
    root.querySelector("#subject-pdf-input")?.click();
  });

  root.querySelector("#subject-pdf-input")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const pdfLimit = canUseFeature("pdfAnalysis");
    if (!pdfLimit.allowed) {
      promptUpgrade(`You used all ${pdfLimit.limit} free monthly PDF analyses. Upgrade to analyze more PDFs!`);
      return;
    }
    const statusEl = root.querySelector("#subject-mat-status");
    if (statusEl) statusEl.textContent = "Extracting PDF text locally...";
    try {
      const plan = getEffectivePlanConfig();
      const res = await extractTextFromPdf(file, { isPro: plan.limits.maxPdfPages > 3 });
      incrementFeatureUsage("pdfAnalysis", 1);
      await addMaterial({
        subjectId: state.activeSubjectId,
        unitId: root.querySelector("#mat-unit-select")?.value || "",
        title: root.querySelector("#mat-title-input")?.value.trim() || file.name.replace(/\.pdf$/i, ""),
        type: "pdf",
        fileName: file.name,
        sizeBytes: file.size,
        pageCount: res.pageCount,
        wordCount: res.wordCount,
        extractedText: res.text,
        blob: file
      });
      showToast(`Saved "${file.name}" (${res.wordCount} words) to IndexedDB!`, "success");
      navigate("subject-detail", { tab: "materials" });
    } catch (err) {
      if (statusEl) statusEl.textContent = err.message;
      showToast(err.message, "error");
    }
  });

  root.querySelector("#all-materials-search")?.addEventListener("input", (e) => {
    state.materialSearch = e.target.value;
    navigate("materials");
  });

  root.querySelectorAll("[data-use-material]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const mats = await getAllMaterials();
      const m = mats.find((x) => x.id === btn.getAttribute("data-use-material"));
      if (!m) return;
      navigate("ai-generator", { prefillNotes: m.extractedText, subjectId: m.subjectId });
      showToast(`Loaded "${m.title}" into AI Study Generator.`, "success");
    });
  });
  root.querySelectorAll("[data-view-material]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const mats = await getAllMaterials();
      const m = mats.find((x) => x.id === btn.getAttribute("data-view-material"));
      if (!m) return;
      els.materialModalTitle.textContent = m.title;
      els.materialModalMeta.textContent = `${m.type.toUpperCase()} • ${m.wordCount || 0} words`;
      els.materialModalContent.textContent = m.extractedText || "No extracted text available.";
      openModal("material-modal");
    });
  });
  root.querySelectorAll("[data-rename-material]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-rename-material");
      const next = prompt("Enter new material title:");
      if (!next || !next.trim()) return;
      await renameMaterial(id, next.trim());
      navigate(state.currentView);
    });
  });
  root.querySelectorAll("[data-delete-material]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Delete this study material?")) return;
      await deleteMaterial(btn.getAttribute("data-delete-material"));
      showToast("Material deleted.", "info");
      navigate(state.currentView);
    });
  });

  // Subject Detail Practice shortcuts
  root.querySelectorAll("[data-launch-subject-practice]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const t = btn.getAttribute("data-launch-subject-practice");
      if (t === "mock") navigate("mock-exam");
      else if (t === "flashcard") {
        setConfigOption("mode", "flashcard");
        navigate("ai-generator", { subjectId: state.activeSubjectId });
      } else navigate("subject-quiz");
    });
  });

  // Planner
  root.querySelector("#add-planner-task-btn")?.addEventListener("click", () => {
    const title = root.querySelector("#planner-title-input")?.value.trim();
    if (!title) return showToast("Enter a task title.", "warning");
    const subId = root.querySelector("#planner-subject-select")?.value || "";
    const sub = getSubjectById(subId);
    addPlannerTask({
      title,
      subjectId: subId,
      subjectName: sub?.name || "General",
      dueDate: root.querySelector("#planner-date-input")?.value || ""
    });
    showToast("Task added to planner!", "success");
    navigate("planner");
  });
  root.querySelectorAll("[data-toggle-planner]").forEach((cb) => {
    cb.addEventListener("change", () => {
      togglePlannerTask(cb.getAttribute("data-toggle-planner"), cb.checked);
      navigate("planner");
    });
  });
  root.querySelectorAll("[data-delete-planner]").forEach((btn) => {
    btn.addEventListener("click", () => {
      deletePlannerTask(btn.getAttribute("data-delete-planner"));
      navigate("planner");
    });
  });

  // History Review
  root.querySelectorAll("[data-review-history]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const h = getQuizHistory().find((x) => x.id === btn.getAttribute("data-review-history"));
      if (!h || !h.items?.length) return showToast("Detailed items not available for this entry.", "info");
      state.isSharedView = true; // don't duplicate history entry on replay
      launchPractice(h.items, h.mode === "assertion_reason" ? "assertion_reason" : "mcq", `${h.title} (Replay)`, {
        subjectId: h.subjectId,
        subjectName: h.subjectName
      });
    });
  });

  // Mistakes
  root.querySelector("#mistake-search-input")?.addEventListener("input", (e) => {
    state.mistakeFilters.search = e.target.value;
    navigate("mistakes");
  });
  root.querySelector("#mistake-subject-filter")?.addEventListener("change", (e) => {
    state.mistakeFilters.subjectFilter = e.target.value;
    navigate("mistakes");
  });
  root.querySelectorAll("[data-toggle-mistake]").forEach((btn) => {
    btn.addEventListener("click", () => {
      toggleMistakeReviewed(
        btn.getAttribute("data-toggle-mistake"),
        btn.getAttribute("data-next-state") === "true"
      );
      navigate("mistakes");
    });
  });
  root.querySelectorAll("[data-delete-mistake]").forEach((btn) => {
    btn.addEventListener("click", () => {
      deleteMistake(btn.getAttribute("data-delete-mistake"));
      navigate("mistakes");
    });
  });
  root.querySelector("#practice-mistakes-btn")?.addEventListener("click", () => {
    const mistakes = getMistakes().slice(0, canUseFeature("mistakesLimit").limit);
    const items = mistakes.map((m, i) => ({
      id: i + 1,
      question: m.question,
      options: m.options?.length === 4 ? m.options : [m.correctAnswer, "Option B", "Option C", "Option D"],
      correctIndex: m.correctIndex ?? 0,
      explanation: m.explanation || "",
      flashcardFront: m.question,
      flashcardBack: m.correctAnswer
    }));
    launchPractice(items, "mcq", "Mistake Notebook Retry", { subjectName: "Mistake Review" });
  });

  // Subscription Demo Mode
  root.querySelectorAll("[data-select-plan]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const planId = btn.getAttribute("data-select-plan");
      activateDemoPlan(planId);
      showToast(
        planId === "free"
          ? "Switched to Free Plan. All your study data is preserved."
          : `Demo preview enabled for ${planId.toUpperCase()} (no real charge).`,
        "success"
      );
      navigate("subscription");
    });
  });
  root.querySelector("#cancel-demo-sub-btn")?.addEventListener("click", () => {
    if (!confirm("Cancel demo subscription? Access continues until period end and all data is preserved.")) return;
    cancelDemoSubscription();
    showToast("Cancellation scheduled. Your data remains safe.", "info");
    navigate("subscription");
  });
  root.querySelector("#open-pro-key-modal-btn")?.addEventListener("click", () => openModal("upgrade-modal"));

  // Profile & Settings
  root.querySelector("#profile-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    saveProfile({
      name: $("prof-name").value.trim(),
      email: $("prof-email").value.trim(),
      university: $("prof-uni").value.trim(),
      course: $("prof-course").value.trim(),
      semester: Number($("prof-sem").value) || 1,
      examGoal: $("prof-goal").value.trim()
    });
    showToast("Profile saved!", "success");
  });

  root.querySelector("#settings-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const prefs = {
      defaultLanguage: $("set-lang").value,
      defaultDifficulty: $("set-diff").value,
      defaultCount: Number($("set-count").value) || 5
    };
    savePreferences(prefs);
    setConfigOption("language", prefs.defaultLanguage);
    setConfigOption("difficulty", prefs.defaultDifficulty);
    showToast("Preferences saved!", "success");
  });

  root.querySelector("#export-data-btn")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(exportAllLocalData(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `notequiz-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup JSON exported!", "success");
  });

  root.querySelector("#reset-data-btn")?.addEventListener("click", () => {
    if (!confirm("Clear local subjects, quiz history, mistakes, and planner tasks?")) return;
    clearAllStudyData();
    showToast("Local study data cleared.", "info");
    navigate("dashboard");
  });
}

/* ================================================================
   Static Event Bindings
   ================================================================ */
function bindStaticEvents() {
  document.querySelectorAll("[data-enter-app]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(btn.getAttribute("data-enter-app") || "dashboard");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  // Sidebar navigation
  document.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(btn.getAttribute("data-nav"));
    });
  });

  els.sidebarToggleBtn.addEventListener("click", () => {
    els.sidebar.classList.add("is-open");
    els.sidebarBackdrop.hidden = false;
  });
  els.sidebarCloseBtn.addEventListener("click", closeMobileSidebar);
  els.sidebarBackdrop.addEventListener("click", closeMobileSidebar);

  els.headerUpgradeBtn.addEventListener("click", () => navigate("subscription"));
  els.modalGoPlansBtn.addEventListener("click", () => {
    closeModal("upgrade-modal");
    navigate("subscription");
  });

  // Modals
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close-modal")));
  });
  document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });
  document.querySelectorAll("[data-open-info]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const info = INFO_CONTENT[btn.getAttribute("data-open-info")];
      if (!info) return;
      els.infoModalTitle.textContent = info.title;
      els.infoModalBody.innerHTML = info.html;
      openModal("info-modal");
    });
  });

  // Subject Form Submit
  els.subjectForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const editId = $("sub-edit-id").value;
    const payload = {
      name: $("sub-name").value.trim(),
      code: $("sub-code").value.trim(),
      university: $("sub-university").value.trim(),
      course: $("sub-course").value.trim(),
      semester: Number($("sub-semester").value),
      academicYear: $("sub-year").value.trim(),
      totalUnits: Number($("sub-total-units").value),
      description: $("sub-desc").value.trim()
    };

    if (!payload.name || !payload.course || !payload.semester || payload.totalUnits < 1) {
      showFeedback(els.subjectFormError, "Please fill all required fields with valid values.", "error");
      return;
    }

    try {
      if (editId) {
        updateSubject(editId, payload);
        showToast("Subject updated!", "success");
      } else {
        addSubject(payload);
        showToast("Subject added!", "success");
      }
      closeModal("subject-modal");
      navigate(state.currentView === "subject-detail" ? "subject-detail" : "subjects");
    } catch (err) {
      showFeedback(els.subjectFormError, err.message, "error");
    }
  });

  // AI Study Generator controls
  const fillSample = () => {
    els.notesTextarea.value = SAMPLE_BIOLOGY_NOTES;
    updateWordCounter();
    showToast("Sample biology notes loaded!", "success");
  };
  els.heroSampleBtn.addEventListener("click", fillSample);
  els.sampleNotesBtn.addEventListener("click", fillSample);
  els.clearNotesBtn.addEventListener("click", () => {
    els.notesTextarea.value = "";
    els.pdfStatusBar.hidden = true;
    updateWordCounter();
  });
  els.notesTextarea.addEventListener("input", updateWordCounter);

  els.uploadPdfBtn.addEventListener("click", () => els.pdfFileInput.click());
  els.pdfFileInput.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const limit = canUseFeature("pdfAnalysis");
    if (!limit.allowed) {
      promptUpgrade(`You used all ${limit.limit} free monthly PDF analyses. Upgrade to continue!`);
      return;
    }
    els.pdfStatusBar.hidden = false;
    els.pdfFileName.textContent = file.name;
    els.pdfExtractStatus.textContent = "Extracting text privately...";
    try {
      const plan = getEffectivePlanConfig();
      const res = await extractTextFromPdf(file, { isPro: plan.limits.maxPdfPages > 3 });
      incrementFeatureUsage("pdfAnalysis", 1);
      els.notesTextarea.value = res.text;
      updateWordCounter();
      els.pdfExtractStatus.textContent = `Extracted ${res.wordCount} words from ${res.extractedPages} page(s).`;
      els.pdfExtractStatus.className = "pdf-extract-status is-success";
      syncPlanUI();
    } catch (err) {
      els.pdfExtractStatus.textContent = err.message;
      els.pdfExtractStatus.className = "pdf-extract-status is-error";
      showToast(err.message, "error");
    } finally {
      els.pdfFileInput.value = "";
    }
  });

  document.querySelectorAll("[data-config-mode]").forEach((btn) =>
    btn.addEventListener("click", () => setConfigOption("mode", btn.getAttribute("data-config-mode")))
  );
  document.querySelectorAll("[data-config-count]").forEach((btn) =>
    btn.addEventListener("click", () => setConfigOption("count", btn.getAttribute("data-config-count")))
  );
  document.querySelectorAll("[data-config-difficulty]").forEach((btn) =>
    btn.addEventListener("click", () => setConfigOption("difficulty", btn.getAttribute("data-config-difficulty")))
  );
  document.querySelectorAll("[data-config-language]").forEach((btn) =>
    btn.addEventListener("click", () => setConfigOption("language", btn.getAttribute("data-config-language")))
  );

  els.generateBtn.addEventListener("click", handleGenerateFromEditor);

  // Practice & Results actions
  els.backToNotesBtn.addEventListener("click", () => navigate("dashboard"));
  els.exitSharedBtn.addEventListener("click", () => {
    clearShareHash();
    state.isSharedView = false;
    els.sharedBanner.hidden = true;
    navigate("ai-generator");
  });
  els.makeOwnQuizBtn.addEventListener("click", () => {
    clearShareHash();
    state.isSharedView = false;
    els.sharedBanner.hidden = true;
    navigate("ai-generator");
  });
  els.switchModeInlineBtn.addEventListener("click", () => {
    if (!state.currentQuiz) return;
    const isFlashcard = !els.flashcardPlayerMount.hidden;
    launchPractice(
      state.currentQuiz.items,
      isFlashcard ? (state.currentQuiz.mode === "assertion_reason" ? "assertion_reason" : "mcq") : "flashcard",
      state.currentQuiz.title,
      state.currentQuizMeta
    );
  });

  els.retryWrongBtn.addEventListener("click", () => {
    const wrong = state.lastSummary?.wrongItems || state.lastSummary?.wrongEntries || [];
    if (!wrong.length) return;
    launchPractice(wrong, state.currentQuiz?.mode === "assertion_reason" ? "assertion_reason" : "mcq", `${state.currentQuiz?.title || "Quiz"} (Retry Wrong)`, state.currentQuizMeta);
  });
  els.resultsSwitchFlashcardsBtn.addEventListener("click", () => {
    if (!state.currentQuiz) return;
    launchPractice(state.currentQuiz.items, "flashcard", state.currentQuiz.title, state.currentQuizMeta);
  });
  els.resultsRetakeAllBtn.addEventListener("click", () => {
    if (!state.currentQuiz) return;
    launchPractice(state.currentQuiz.items, state.currentQuiz.mode, state.currentQuiz.title, state.currentQuizMeta);
  });

  els.challengeFriendBtn.addEventListener("click", () => {
    if (!state.currentQuiz) return;
    try {
      const { url, sharedCount } = buildShareUrl(state.currentQuiz);
      els.shareUrlInput.value = url;
      els.shareModalNote.textContent = `Share these ${sharedCount} questions on WhatsApp. No login required.`;
      els.whatsappShareBtn.onclick = () => window.open(buildWhatsAppShareUrl(url, state.currentQuiz.title), "_blank", "noopener,noreferrer");
      els.nativeShareBtn.hidden = !navigator.share;
      els.nativeShareBtn.onclick = () => navigator.share({ title: state.currentQuiz.title, url }).catch(() => {});
      openModal("share-modal");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  els.copyShareLinkBtn.addEventListener("click", async () => {
    await copyTextToClipboard(els.shareUrlInput.value);
    showToast("Share link copied!", "success");
  });

  els.downloadPdfBtn.addEventListener("click", async () => {
    const expLimit = canUseFeature("revisionExports");
    if (!expLimit.allowed) {
      promptUpgrade(`You used all ${expLimit.limit} free monthly revision PDF export(s). Upgrade to NoteQuiz Plus for 10/month!`);
      return;
    }
    try {
      els.downloadPdfBtn.disabled = true;
      await exportRevisionPdf(state.currentQuiz);
      incrementFeatureUsage("revisionExports", 1);
      syncPlanUI();
      showToast("Revision PDF downloaded!", "success");
    } catch (err) {
      showToast(err.message || "PDF export failed.", "error");
    } finally {
      els.downloadPdfBtn.disabled = false;
    }
  });

  // Legacy signed Pro Key verification
  els.verifyProKeyBtn.addEventListener("click", async () => {
    const key = els.proKeyInput.value.trim().toUpperCase();
    if (!key) return showFeedback(els.proKeyFeedback, "Enter a Pro Access Key.", "error");
    els.verifyProKeyBtn.disabled = true;
    try {
      const res = await fetch("/.netlify/functions/verify-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key })
      });
      const data = await res.json();
      if (!res.ok || !data.valid) throw new Error(data.error || "Invalid key.");
      state.pro = { active: true, key, plan: data.plan, expiresAt: Number(data.expiresAt) };
      localStorage.setItem(STORAGE_PRO_KEY, JSON.stringify(state.pro));
      syncPlanUI();
      showFeedback(els.proKeyFeedback, `Verified! ${data.plan} unlocked.`, "success");
      showToast("Pro Access Key verified!", "success");
    } catch (err) {
      showFeedback(els.proKeyFeedback, err.message, "error");
    } finally {
      els.verifyProKeyBtn.disabled = false;
    }
  });

  els.removeProKeyBtn.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_PRO_KEY);
    state.pro = { active: false, key: "", plan: "", expiresAt: 0 };
    syncPlanUI();
    showFeedback(els.proKeyFeedback, "Pro key removed.", "info");
  });
}

function tryLoadSharedQuizOnBoot() {
  if (!window.location.hash.startsWith("#quiz=")) return false;
  const attempt = (tries = 10) => {
    if (!window.LZString && tries > 0) {
      setTimeout(() => attempt(tries - 1), 120);
      return;
    }
    try {
      const shared = loadQuizFromUrlHash();
      if (!shared) return;
      state.isSharedView = true;
      els.sharedBanner.hidden = false;
      els.sharedBannerTitle.textContent = `Shared Quiz: ${shared.title} (${shared.items.length} questions)`;
      launchPractice(shared.items, shared.mode, shared.title, { title: shared.title });
    } catch (err) {
      clearShareHash();
      showToast(err.message || "Invalid shared link.", "error");
      navigate("dashboard");
    }
  };
  attempt();
  return true;
}

function init() {
  loadSavedProKey();
  bindStaticEvents();
  const prefs = getPreferences();
  setConfigOption("language", prefs.defaultLanguage || "english");
  setConfigOption("difficulty", prefs.defaultDifficulty || "direct");
  syncPlanUI();

  if (!tryLoadSharedQuizOnBoot()) {
    const hashView = window.location.hash.slice(1);
    const appViews = new Set([
      "dashboard", "subjects", "subject-detail", "materials", "ai-generator",
      "planner", "subject-quiz", "mock-exam", "analytics", "mistakes",
      "weak-topics", "revision", "recommendations", "subscription",
      "profile", "settings", "help"
    ]);
    if (appViews.has(hashView)) {
      navigate(hashView);
    }
  }
}

init();
