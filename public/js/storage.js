/**
 * NoteQuiz Persistent Storage Layer
 * - LocalStorage: subjects, units, topics, quizHistory, mistakes, subscription, profile, preferences, planner
 * - IndexedDB: large study materials (PDF files & long text notes) — NEVER stored in LocalStorage
 * - Migration-safe: never wipes existing keys; handles Pro key compatibility
 */

import { getPlanConfig, PLAN_IDS } from "./planConfig.js";

const KEYS = {
  SUBJECTS: "notequiz_subjects_v2",
  HISTORY: "notequiz_quiz_history_v2",
  MISTAKES: "notequiz_mistakes_v2",
  SUBSCRIPTION: "notequiz_subscription_v2",
  PROFILE: "notequiz_profile_v2",
  PREFS: "notequiz_prefs_v2",
  PLANNER: "notequiz_planner_v2",
  PRO_KEY_LEGACY: "notequiz_pro_access_v1"
};

const IDB_NAME = "notequiz_materials_db";
const IDB_VERSION = 1;
const IDB_STORE = "materials";

export function uid(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function getMonthKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function getNextMonthResetDate() {
  const d = new Date();
  const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return next.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/* ================================================================
   Subjects, Units & Topics CRUD
   ================================================================ */
export function getSubjects() {
  const list = readJson(KEYS.SUBJECTS, []);
  return Array.isArray(list) ? list : [];
}

export function getSubjectById(subjectId) {
  return getSubjects().find((s) => s.id === subjectId) || null;
}

export function saveSubjects(subjects) {
  writeJson(KEYS.SUBJECTS, subjects);
}

export function addSubject(data) {
  const subjects = getSubjects();
  const now = new Date().toISOString();
  const nameNorm = String(data.name || "").trim().toLowerCase();
  const courseNorm = String(data.course || "").trim().toLowerCase();
  const semNum = Number(data.semester);

  const dup = subjects.find(
    (s) =>
      s.name.trim().toLowerCase() === nameNorm &&
      s.course.trim().toLowerCase() === courseNorm &&
      Number(s.semester) === semNum
  );
  if (dup) {
    throw new Error(`"${data.name}" already exists in ${data.course}, Semester ${semNum}.`);
  }

  const subject = {
    id: uid("sub"),
    name: String(data.name).trim(),
    code: String(data.code || "").trim(),
    university: String(data.university || "").trim(),
    course: String(data.course).trim(),
    semester: semNum,
    academicYear: String(data.academicYear || "").trim(),
    description: String(data.description || "").trim(),
    totalUnits: Math.max(1, Number(data.totalUnits) || 1),
    units: [],
    createdAt: now,
    updatedAt: now
  };

  subjects.unshift(subject);
  saveSubjects(subjects);
  return subject;
}

export function updateSubject(subjectId, patch) {
  const subjects = getSubjects();
  const idx = subjects.findIndex((s) => s.id === subjectId);
  if (idx === -1) throw new Error("Subject not found.");

  const nextName = patch.name !== undefined ? String(patch.name).trim() : subjects[idx].name;
  const nextCourse = patch.course !== undefined ? String(patch.course).trim() : subjects[idx].course;
  const nextSem = patch.semester !== undefined ? Number(patch.semester) : Number(subjects[idx].semester);

  const dup = subjects.find(
    (s, i) =>
      i !== idx &&
      s.name.trim().toLowerCase() === nextName.toLowerCase() &&
      s.course.trim().toLowerCase() === nextCourse.toLowerCase() &&
      Number(s.semester) === nextSem
  );
  if (dup) {
    throw new Error(`"${nextName}" already exists in ${nextCourse}, Semester ${nextSem}.`);
  }

  subjects[idx] = {
    ...subjects[idx],
    ...patch,
    name: nextName,
    course: nextCourse,
    semester: nextSem,
    totalUnits: Math.max(1, Number(patch.totalUnits ?? subjects[idx].totalUnits) || 1),
    updatedAt: new Date().toISOString()
  };
  saveSubjects(subjects);
  return subjects[idx];
}

export function deleteSubject(subjectId) {
  const subjects = getSubjects().filter((s) => s.id !== subjectId);
  saveSubjects(subjects);
}

export function addUnit(subjectId, unitTitle) {
  const subjects = getSubjects();
  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject) throw new Error("Subject not found.");
  const unit = {
    id: uid("unit"),
    title: String(unitTitle).trim(),
    topics: [],
    createdAt: new Date().toISOString()
  };
  subject.units = Array.isArray(subject.units) ? subject.units : [];
  subject.units.push(unit);
  if (subject.units.length > subject.totalUnits) {
    subject.totalUnits = subject.units.length;
  }
  subject.updatedAt = new Date().toISOString();
  saveSubjects(subjects);
  return unit;
}

export function updateUnit(subjectId, unitId, newTitle) {
  const subjects = getSubjects();
  const subject = subjects.find((s) => s.id === subjectId);
  const unit = subject?.units?.find((u) => u.id === unitId);
  if (!unit) throw new Error("Unit not found.");
  unit.title = String(newTitle).trim();
  subject.updatedAt = new Date().toISOString();
  saveSubjects(subjects);
  return unit;
}

export function deleteUnit(subjectId, unitId) {
  const subjects = getSubjects();
  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject) return;
  subject.units = (subject.units || []).filter((u) => u.id !== unitId);
  subject.updatedAt = new Date().toISOString();
  saveSubjects(subjects);
}

export function addTopic(subjectId, unitId, topicTitle) {
  const subjects = getSubjects();
  const subject = subjects.find((s) => s.id === subjectId);
  const unit = subject?.units?.find((u) => u.id === unitId);
  if (!unit) throw new Error("Unit not found.");
  const topic = {
    id: uid("top"),
    title: String(topicTitle).trim(),
    completed: false,
    notes: "",
    createdAt: new Date().toISOString()
  };
  unit.topics = Array.isArray(unit.topics) ? unit.topics : [];
  unit.topics.push(topic);
  subject.updatedAt = new Date().toISOString();
  saveSubjects(subjects);
  return topic;
}

export function updateTopic(subjectId, unitId, topicId, patch) {
  const subjects = getSubjects();
  const subject = subjects.find((s) => s.id === subjectId);
  const unit = subject?.units?.find((u) => u.id === unitId);
  const topic = unit?.topics?.find((t) => t.id === topicId);
  if (!topic) throw new Error("Topic not found.");
  Object.assign(topic, patch);
  subject.updatedAt = new Date().toISOString();
  saveSubjects(subjects);
  return topic;
}

export function deleteTopic(subjectId, unitId, topicId) {
  const subjects = getSubjects();
  const subject = subjects.find((s) => s.id === subjectId);
  const unit = subject?.units?.find((u) => u.id === unitId);
  if (!unit) return;
  unit.topics = (unit.topics || []).filter((t) => t.id !== topicId);
  subject.updatedAt = new Date().toISOString();
  saveSubjects(subjects);
}

export function toggleUnitCompleted(subjectId, unitId, completed) {
  const subjects = getSubjects();
  const subject = subjects.find((s) => s.id === subjectId);
  const unit = subject?.units?.find((u) => u.id === unitId);
  if (!unit) return;
  unit.completedManual = Boolean(completed);
  (unit.topics || []).forEach((t) => {
    t.completed = Boolean(completed);
  });
  subject.updatedAt = new Date().toISOString();
  saveSubjects(subjects);
}

export function computeSubjectStats(subject) {
  const units = subject?.units || [];
  let totalTopics = 0;
  let completedTopics = 0;
  let completedUnits = 0;

  units.forEach((u) => {
    const topics = u.topics || [];
    totalTopics += topics.length;
    const done = topics.filter((t) => t.completed).length;
    completedTopics += done;
    if ((topics.length > 0 && done === topics.length) || (topics.length === 0 && u.completedManual)) {
      completedUnits += 1;
    }
  });

  const denomUnits = Math.max(subject?.totalUnits || 0, units.length, 1);
  const completionPct =
    totalTopics > 0
      ? Math.round((completedTopics / totalTopics) * 100)
      : Math.round((completedUnits / denomUnits) * 100);

  return {
    unitsAdded: units.length,
    totalUnits: Math.max(subject?.totalUnits || 0, units.length),
    completedUnits,
    totalTopics,
    completedTopics,
    pendingTopics: Math.max(0, totalTopics - completedTopics),
    completionPct: Math.min(100, completionPct)
  };
}

/* ================================================================
   IndexedDB Study Materials Store (PDF blobs + long text notes)
   ================================================================ */
let dbPromise = null;

function openMaterialsDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB is not supported in this browser."));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        const store = db.createObjectStore(IDB_STORE, { keyPath: "id" });
        store.createIndex("subjectId", "subjectId", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open materials database."));
  });
  return dbPromise;
}

export async function getAllMaterials() {
  const db = await openMaterialsDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const req = tx.objectStore(IDB_STORE).getAll();
    req.onsuccess = () => {
      const items = Array.isArray(req.result) ? req.result : [];
      items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getMaterialsBySubject(subjectId) {
  const all = await getAllMaterials();
  return all.filter((m) => m.subjectId === subjectId);
}

export async function addMaterial(material) {
  const db = await openMaterialsDb();
  const record = {
    id: uid("mat"),
    subjectId: material.subjectId || "",
    unitId: material.unitId || "",
    title: String(material.title || "Untitled Material").trim(),
    type: material.type || "text", // "pdf" | "text"
    fileName: material.fileName || "",
    sizeBytes: Number(material.sizeBytes) || 0,
    pageCount: Number(material.pageCount) || 0,
    wordCount: Number(material.wordCount) || 0,
    extractedText: String(material.extractedText || ""),
    blob: material.blob || null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error);
  });
}

export async function renameMaterial(id, newTitle) {
  const db = await openMaterialsDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    const store = tx.objectStore(IDB_STORE);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const rec = getReq.result;
      if (!rec) return reject(new Error("Material not found."));
      rec.title = String(newTitle).trim();
      rec.updatedAt = new Date().toISOString();
      store.put(rec);
    };
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteMaterial(id) {
  const db = await openMaterialsDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteMaterialsBySubject(subjectId) {
  const items = await getMaterialsBySubject(subjectId);
  for (const m of items) {
    await deleteMaterial(m.id);
  }
}

/* ================================================================
   Quiz History & Smart Mistake Notebook
   ================================================================ */
export function getQuizHistory() {
  const list = readJson(KEYS.HISTORY, []);
  return Array.isArray(list) ? list : [];
}

export function saveQuizAttempt(attempt) {
  const history = getQuizHistory();
  const record = {
    id: uid("quiz"),
    title: attempt.title || "NoteQuiz Practice",
    mode: attempt.mode || "mcq",
    subjectId: attempt.subjectId || "",
    subjectName: attempt.subjectName || "General Notes",
    unitId: attempt.unitId || "",
    unitTitle: attempt.unitTitle || "",
    topicId: attempt.topicId || "",
    topicTitle: attempt.topicTitle || "",
    total: Number(attempt.total) || 0,
    correct: Number(attempt.correct) || 0,
    incorrect: Number(attempt.incorrect) || 0,
    unattempted: Number(attempt.unattempted) || 0,
    score: Number(attempt.score) || 0,
    accuracy: Number(attempt.accuracy) || 0,
    timeTakenSec: Number(attempt.timeTakenSec) || 0,
    items: Array.isArray(attempt.items) ? attempt.items : [],
    answers: attempt.answers || {},
    createdAt: new Date().toISOString()
  };

  history.unshift(record);
  // Keep latest 100 attempts to protect LocalStorage quota
  writeJson(KEYS.HISTORY, history.slice(0, 100));
  return record;
}

export function getMistakes() {
  const list = readJson(KEYS.MISTAKES, []);
  return Array.isArray(list) ? list : [];
}

export function recordMistakes(entries) {
  if (!Array.isArray(entries) || !entries.length) return 0;
  const current = getMistakes();
  const existingKeys = new Set(
    current.map((m) => `${(m.subjectId || "gen")}:${(m.question || "").trim().toLowerCase()}`)
  );

  let added = 0;
  entries.forEach((e) => {
    const dedupKey = `${(e.subjectId || "gen")}:${(e.question || "").trim().toLowerCase()}`;
    if (existingKeys.has(dedupKey)) return;
    existingKeys.add(dedupKey);
    current.unshift({
      id: uid("mst"),
      question: e.question || "",
      options: Array.isArray(e.options) ? e.options : [],
      selectedIndex: typeof e.selectedIndex === "number" ? e.selectedIndex : -1,
      selectedAnswer: e.selectedAnswer || "Unattempted",
      correctIndex: typeof e.correctIndex === "number" ? e.correctIndex : 0,
      correctAnswer: e.correctAnswer || "",
      explanation: e.explanation || "",
      assertion: e.assertion || "",
      reason: e.reason || "",
      subjectId: e.subjectId || "",
      subjectName: e.subjectName || "General Notes",
      unitTitle: e.unitTitle || "",
      topicTitle: e.topicTitle || "",
      reviewed: false,
      createdAt: new Date().toISOString()
    });
    added += 1;
  });

  writeJson(KEYS.MISTAKES, current.slice(0, 500));
  return added;
}

export function toggleMistakeReviewed(id, reviewed) {
  const list = getMistakes();
  const m = list.find((item) => item.id === id);
  if (m) {
    m.reviewed = Boolean(reviewed);
    writeJson(KEYS.MISTAKES, list);
  }
}

export function deleteMistake(id) {
  writeJson(KEYS.MISTAKES, getMistakes().filter((item) => item.id !== id));
}

/* ================================================================
   Study Planner Tasks
   ================================================================ */
export function getPlannerTasks() {
  const list = readJson(KEYS.PLANNER, []);
  return Array.isArray(list) ? list : [];
}

export function addPlannerTask(task) {
  const list = getPlannerTasks();
  const record = {
    id: uid("pln"),
    title: String(task.title || "").trim(),
    subjectId: task.subjectId || "",
    subjectName: task.subjectName || "General",
    dueDate: task.dueDate || "",
    completed: false,
    createdAt: new Date().toISOString()
  };
  list.unshift(record);
  writeJson(KEYS.PLANNER, list);
  return record;
}

export function togglePlannerTask(id, completed) {
  const list = getPlannerTasks();
  const t = list.find((x) => x.id === id);
  if (t) {
    t.completed = Boolean(completed);
    writeJson(KEYS.PLANNER, list);
  }
}

export function deletePlannerTask(id) {
  writeJson(KEYS.PLANNER, getPlannerTasks().filter((x) => x.id !== id));
}

/* ================================================================
   Freemium Subscription & Monthly Usage Tracking
   (MVP LocalStorage only — production MUST enforce server-side!)
   ================================================================ */
function defaultSubscription() {
  return {
    plan: PLAN_IDS.FREE,
    status: "active",
    isDemo: false,
    startDate: null,
    expiryDate: null,
    billingCycle: "monthly",
    cancelAtPeriodEnd: false,
    usageMonth: getMonthKey(),
    usage: {
      aiQuiz: 0,
      pdfAnalysis: 0,
      mockTests: 0,
      flashcards: 0,
      revisionExports: 0
    },
    billingHistory: []
  };
}

export function getSubscription() {
  const raw = readJson(KEYS.SUBSCRIPTION, null);
  const sub = raw ? { ...defaultSubscription(), ...raw } : defaultSubscription();
  sub.usage = { ...defaultSubscription().usage, ...(sub.usage || {}) };
  sub.billingHistory = Array.isArray(sub.billingHistory) ? sub.billingHistory : [];

  // Auto-reset monthly usage on new calendar month
  const currentMonth = getMonthKey();
  if (sub.usageMonth !== currentMonth) {
    sub.usageMonth = currentMonth;
    sub.usage = defaultSubscription().usage;
    writeJson(KEYS.SUBSCRIPTION, sub);
  }

  // Auto-downgrade expired paid plans while preserving ALL user data
  if (sub.plan !== PLAN_IDS.FREE && sub.expiryDate && Date.now() > Date.parse(sub.expiryDate)) {
    sub.plan = PLAN_IDS.FREE;
    sub.status = "expired";
    sub.cancelAtPeriodEnd = false;
    sub.isDemo = false;
    writeJson(KEYS.SUBSCRIPTION, sub);
  }

  // Check if a verified legacy signed Pro Access Key is active
  try {
    const legacy = readJson(KEYS.PRO_KEY_LEGACY, null);
    if (legacy && legacy.key && Number(legacy.expiresAt) > Date.now() && sub.plan === PLAN_IDS.FREE) {
      sub.effectivePlan = PLAN_IDS.PRO;
      sub.legacyProKey = legacy;
    } else {
      sub.effectivePlan = sub.plan;
      sub.legacyProKey = null;
    }
  } catch {
    sub.effectivePlan = sub.plan;
  }

  return sub;
}

export function saveSubscription(sub) {
  const clean = { ...sub };
  delete clean.effectivePlan;
  delete clean.legacyProKey;
  writeJson(KEYS.SUBSCRIPTION, clean);
}

export function getEffectivePlanConfig() {
  const sub = getSubscription();
  return getPlanConfig(sub.effectivePlan || sub.plan);
}

export function canUseFeature(featureKey, amount = 1) {
  const sub = getSubscription();
  const plan = getPlanConfig(sub.effectivePlan || sub.plan);
  const limit = plan.limits[featureKey];
  if (typeof limit !== "number") return { allowed: Boolean(limit), used: 0, limit: 0, remaining: 0 };

  const used =
    featureKey === "mistakesLimit"
      ? getMistakes().length
      : Number(sub.usage[featureKey] || 0);
  const remaining = Math.max(0, limit - used);
  return {
    allowed: used + amount <= limit,
    used,
    limit,
    remaining,
    plan
  };
}

export function incrementFeatureUsage(featureKey, amount = 1) {
  const sub = getSubscription();
  if (!(featureKey in sub.usage)) sub.usage[featureKey] = 0;
  sub.usage[featureKey] += amount;
  saveSubscription(sub);
  return sub.usage[featureKey];
}

export function activateDemoPlan(planId) {
  const sub = getSubscription();
  const plan = getPlanConfig(planId);
  const now = new Date();
  const expiry = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  sub.plan = plan.id;
  sub.status = "active";
  sub.isDemo = plan.id !== PLAN_IDS.FREE;
  sub.startDate = plan.id === PLAN_IDS.FREE ? null : now.toISOString();
  sub.expiryDate = plan.id === PLAN_IDS.FREE ? null : expiry.toISOString();
  sub.cancelAtPeriodEnd = false;

  sub.billingHistory.unshift({
    id: uid("bill"),
    planName: plan.name,
    amount: plan.price,
    status: plan.id === PLAN_IDS.FREE ? "Free" : "Demo Preview (No Charge)",
    date: now.toISOString()
  });
  sub.billingHistory = sub.billingHistory.slice(0, 20);
  saveSubscription(sub);
  return getSubscription();
}

export function cancelDemoSubscription() {
  const sub = getSubscription();
  if (sub.plan === PLAN_IDS.FREE) return sub;
  sub.cancelAtPeriodEnd = true;
  sub.status = "cancelled_at_period_end";
  sub.billingHistory.unshift({
    id: uid("bill"),
    planName: getPlanConfig(sub.plan).name,
    amount: 0,
    status: "Cancellation Scheduled (Access continues till expiry)",
    date: new Date().toISOString()
  });
  saveSubscription(sub);
  return getSubscription();
}

/* ================================================================
   Profile & Preferences
   ================================================================ */
export function getProfile() {
  return readJson(KEYS.PROFILE, {
    name: "",
    email: "",
    university: "",
    course: "MSc Computer Science",
    semester: 1,
    examGoal: ""
  });
}

export function saveProfile(profile) {
  writeJson(KEYS.PROFILE, { ...getProfile(), ...profile });
}

export function getPreferences() {
  return readJson(KEYS.PREFS, {
    defaultLanguage: "english",
    defaultDifficulty: "direct",
    defaultCount: 5,
    showStudyTips: true
  });
}

export function savePreferences(prefs) {
  writeJson(KEYS.PREFS, { ...getPreferences(), ...prefs });
}

export function exportAllLocalData() {
  return {
    exportedAt: new Date().toISOString(),
    subjects: getSubjects(),
    quizHistory: getQuizHistory(),
    mistakes: getMistakes(),
    planner: getPlannerTasks(),
    profile: getProfile(),
    preferences: getPreferences()
  };
}

export function clearAllStudyData() {
  [KEYS.SUBJECTS, KEYS.HISTORY, KEYS.MISTAKES, KEYS.PLANNER].forEach((k) => {
    localStorage.removeItem(k);
  });
}
