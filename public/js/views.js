/**
 * NoteQuiz Modular View Templates
 * Pure render helpers for Dashboard, Prepare, Practice, Improve, Subscription, Account.
 * Zero fake analytics — every number is derived from actual user data in storage.js.
 */

import {
  PLANS,
  PLAN_ORDER,
  COMPARISON_ROWS,
  SUBSCRIPTION_FAQS,
  FEATURE_LABELS,
  getPlanConfig
} from "./planConfig.js";
import {
  getSubjects,
  computeSubjectStats,
  getQuizHistory,
  getMistakes,
  getPlannerTasks,
  getSubscription,
  canUseFeature,
  getNextMonthResetDate,
  getProfile,
  getPreferences
} from "./storage.js";
import { renderHorizontalBarChart, renderTrendChart } from "./charts.js";

export function esc(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function fmtDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function fmtDuration(sec = 0) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}m ${r}s` : `${r}s`;
}

export function renderAllowanceStrip() {
  return "";
}

/* ================================================================
   1. DASHBOARD
   ================================================================ */
export function renderDashboardView(materialsCount = 0) {
  const subjects = getSubjects();
  const history = getQuizHistory();
  const mistakes = getMistakes();
  const profile = getProfile();
  const sub = getSubscription();
  const plan = getPlanConfig(sub.effectivePlan || sub.plan);

  const totalQuizzes = history.length;
  const avgAccuracy = totalQuizzes
    ? Math.round(history.reduce((sum, h) => sum + (Number(h.accuracy) || 0), 0) / totalQuizzes)
    : 0;
  const unreviewedMistakes = mistakes.filter((m) => !m.reviewed).length;
  const greetingName = profile.name ? `, ${esc(profile.name)}` : "";

  const recentRows = history.slice(0, 5)
    .map(
      (h) => `
      <tr>
        <td><strong>${esc(h.title)}</strong></td>
        <td>${esc(h.subjectName || "General Notes")}</td>
        <td>${esc(h.score)} / ${esc(h.total)}</td>
        <td><span class="badge ${h.accuracy >= 75 ? "badge-success" : h.accuracy >= 50 ? "badge-primary" : "badge-neutral"}">${h.accuracy}%</span></td>
        <td>${fmtDate(h.createdAt)}</td>
      </tr>
    `
    )
    .join("");

  return `
    <div class="page-header">
      <div>
        <h2 class="page-title">Welcome back${greetingName}</h2>
        <p class="page-subtitle">PREPARE. PRACTICE. IMPROVE. &mdash; Your Personal AI-Powered Exam Preparation Partner.</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-secondary" data-nav="subjects">+ Add Subject</button>
        <button type="button" class="btn btn-primary" data-nav="ai-generator">Generate AI Quiz</button>
      </div>
    </div>

    ${renderAllowanceStrip("aiQuiz", "AI Quiz Generations")}

    <div class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-label">Subjects Organized</span>
        <strong class="kpi-value">${subjects.length}</strong>
        <span class="kpi-sub">${materialsCount} study material(s)</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Quizzes Attempted</span>
        <strong class="kpi-value">${totalQuizzes}</strong>
        <span class="kpi-sub">${totalQuizzes ? "Saved in history" : "Start your first quiz"}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Overall Accuracy</span>
        <strong class="kpi-value">${totalQuizzes ? `${avgAccuracy}%` : "—"}</strong>
        <span class="kpi-sub">${totalQuizzes ? "Based on real attempts" : "No attempts yet"}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Mistakes to Review</span>
        <strong class="kpi-value">${unreviewedMistakes}</strong>
        <span class="kpi-sub">${plan.name} plan</span>
      </div>
    </div>

    <div class="pillar-grid">
      <div class="pillar-card">
        <div class="pillar-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
        </div>
        <h3>1. PREPARE</h3>
        <p>Organize subjects, units, topics, typed PDFs, study planner tasks, and generate AI notes-to-quiz sets.</p>
        <button type="button" class="btn btn-secondary btn-sm" data-nav="subjects">Open My Subjects &rarr;</button>
      </div>
      <div class="pillar-card">
        <div class="pillar-icon is-blue">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
        </div>
        <h3>2. PRACTICE</h3>
        <p>Attempt Subject-wise Quizzes and realistic timed Mock Examinations.</p>
        <button type="button" class="btn btn-secondary btn-sm" data-nav="subject-quiz">Start Subject Quiz &rarr;</button>
      </div>
      <div class="pillar-card">
        <div class="pillar-icon is-green">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
        </div>
        <h3>3. IMPROVE</h3>
        <p>Track real performance analytics and review your Smart Mistake Notebook.</p>
        <button type="button" class="btn btn-secondary btn-sm" data-nav="analytics">View Performance &rarr;</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Recent Quiz Activity</h3>
          <p class="card-subtitle">Your latest completed attempts across all subjects.</p>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-nav="analytics">View Analytics</button>
      </div>
      ${
        history.length
          ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Quiz</th><th>Subject</th><th>Score</th><th>Accuracy</th><th>Date</th></tr></thead><tbody>${recentRows}</tbody></table></div>`
          : `<div class="empty-state"><h3>No quiz attempts yet.</h3><p>Start your first quiz from your notes or a subject to see your activity here.</p><button type="button" class="btn btn-primary" data-nav="ai-generator">Generate Your First Quiz</button></div>`
      }
    </div>
  `;
}

/* ================================================================
   2. PREPARE: MY SUBJECTS
   ================================================================ */
export function renderSubjectsView({ search = "", courseFilter = "", semesterFilter = "" } = {}) {
  const all = getSubjects();
  const courses = [...new Set(all.map((s) => s.course).filter(Boolean))];
  const filtered = all.filter((s) => {
    const matchSearch =
      !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      (s.code || "").toLowerCase().includes(search.toLowerCase());
    const matchCourse = !courseFilter || s.course === courseFilter;
    const matchSem = !semesterFilter || String(s.semester) === String(semesterFilter);
    return matchSearch && matchCourse && matchSem;
  });

  const cards = filtered
    .map((s) => {
      const stats = computeSubjectStats(s);
      return `
        <div class="subject-card">
          <div class="subject-card-top">
            <div>
              <h3 class="subject-card-title">${esc(s.name)}</h3>
              <p class="subject-card-meta">${esc(s.code || "No code")} &bull; ${esc(s.course)} &bull; Sem ${esc(s.semester)}</p>
              ${s.university ? `<p class="subject-card-meta">${esc(s.university)}</p>` : ""}
            </div>
            <span class="badge badge-primary">${stats.completionPct}%</span>
          </div>

          <div>
            <div class="progress-header" style="margin-bottom:5px;font-size:12px;">
              <span>${stats.completedUnits} / ${stats.totalUnits} units completed</span>
              <span>${stats.completedTopics} / ${stats.totalTopics} topics</span>
            </div>
            <div class="progress-track" style="margin-bottom:0;height:7px;">
              <div class="progress-fill" style="width:${stats.completionPct}%;"></div>
            </div>
          </div>

          <p class="subject-card-meta">Updated ${fmtDate(s.updatedAt)}</p>

          <div class="subject-card-actions">
            <button type="button" class="btn btn-primary btn-sm" data-open-subject="${esc(s.id)}">Open Subject</button>
            <button type="button" class="btn btn-secondary btn-sm" data-edit-subject="${esc(s.id)}">Edit</button>
            <button type="button" class="btn btn-ghost btn-sm text-error-hover" data-delete-subject="${esc(s.id)}">Delete</button>
          </div>
        </div>
      `;
    })
    .join("");

  return `
    <div class="page-header">
      <div>
        <h2 class="page-title">My Subjects</h2>
        <p class="page-subtitle">Organize your academic subjects and build your personalized study workspace.</p>
      </div>
      <button type="button" class="btn btn-primary" id="add-subject-btn">+ Add New Subject</button>
    </div>

    <div class="toolbar">
      <input type="search" id="subject-search-input" class="text-input" placeholder="Search subject name or code..." value="${esc(search)}" />
      <select id="subject-course-filter" class="select-input" aria-label="Filter by course">
        <option value="">All Courses</option>
        ${courses.map((c) => `<option value="${esc(c)}" ${c === courseFilter ? "selected" : ""}>${esc(c)}</option>`).join("")}
      </select>
      <select id="subject-sem-filter" class="select-input" aria-label="Filter by semester">
        <option value="">All Semesters</option>
        ${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<option value="${n}" ${String(n) === String(semesterFilter) ? "selected" : ""}>Semester ${n}</option>`).join("")}
      </select>
    </div>

    ${
      filtered.length
        ? `<div class="subjects-grid">${cards}</div>`
        : `<div class="empty-state">
            <h3>${all.length ? "No matching subjects found." : "You haven't added any subjects yet."}</h3>
            <p>${all.length ? "Try clearing your search or filters." : "Add your first subject to start organizing your units, topics, and study materials."}</p>
            <button type="button" class="btn btn-primary" id="empty-add-subject-btn">+ Add First Subject</button>
            ${!all.length ? `
              <div class="subject-example-section">
                <div class="subject-example-heading">
                  <h4>Or start with an example</h4>
                  <p>Choose a ready-made subject, then save it to your workspace.</p>
                </div>
                <div class="subject-example-grid">
                  <article class="subject-example-card">
                    <span class="subject-example-code">DSA-101</span>
                    <h4>Data Structures &amp; Algorithms</h4>
                    <p>BSc Computer Science · Semester 3</p>
                    <button type="button" class="btn btn-secondary btn-sm" data-example-subject="dsa">Use This Example</button>
                  </article>
                  <article class="subject-example-card">
                    <span class="subject-example-code">OS-201</span>
                    <h4>Operating System</h4>
                    <p>BSc Computer Science · Semester 4</p>
                    <button type="button" class="btn btn-secondary btn-sm" data-example-subject="os">Use This Example</button>
                  </article>
                  <article class="subject-example-card">
                    <span class="subject-example-code">DBMS-301</span>
                    <h4>Database Management System</h4>
                    <p>MSc Computer Science · Semester 1</p>
                    <button type="button" class="btn btn-secondary btn-sm" data-example-subject="dbms">Use This Example</button>
                  </article>
                </div>
              </div>
            ` : ""}
          </div>`
    }
  `;
}

/* ================================================================
   2B. PREPARE: SUBJECT DETAILS (5 TABS)
   ================================================================ */
export function renderSubjectDetailsView(subject, activeTab = "overview", materials = []) {
  const stats = computeSubjectStats(subject);
  const history = getQuizHistory().filter((h) => h.subjectId === subject.id);
  const avgAcc = history.length
    ? Math.round(history.reduce((s, h) => s + (h.accuracy || 0), 0) / history.length)
    : 0;

  const tabs = [
    ["overview", "Overview"],
    ["units", "Units & Topics"],
    ["materials", "Study Materials"],
    ["practice", "Practice"],
    ["progress", "Progress"]
  ];

  let bodyHtml = "";

  if (activeTab === "overview") {
    bodyHtml = `
      <div class="kpi-grid">
        <div class="kpi-card"><span class="kpi-label">Total Units</span><strong class="kpi-value">${stats.totalUnits}</strong><span class="kpi-sub">${stats.completedUnits} completed</span></div>
        <div class="kpi-card"><span class="kpi-label">Completion</span><strong class="kpi-value">${stats.completionPct}%</strong><span class="kpi-sub">${stats.completedTopics}/${stats.totalTopics} topics</span></div>
        <div class="kpi-card"><span class="kpi-label">Study Materials</span><strong class="kpi-value">${materials.length}</strong><span class="kpi-sub">Stored privately</span></div>
        <div class="kpi-card"><span class="kpi-label">Quizzes Attempted</span><strong class="kpi-value">${history.length}</strong><span class="kpi-sub">${history.length ? `${avgAcc}% avg accuracy` : "No quizzes yet"}</span></div>
      </div>
      <div class="card">
        <h3 class="card-title" style="margin-bottom:8px;">Subject Information</h3>
        <p style="color:var(--color-text-secondary);margin-bottom:12px;">${esc(subject.description || "No description added yet.")}</p>
        <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:13px;">
          <span class="badge badge-neutral">Code: ${esc(subject.code || "—")}</span>
          <span class="badge badge-neutral">Course: ${esc(subject.course)}</span>
          <span class="badge badge-neutral">Semester ${esc(subject.semester)}</span>
          ${subject.university ? `<span class="badge badge-neutral">${esc(subject.university)}</span>` : ""}
          ${subject.academicYear ? `<span class="badge badge-neutral">AY ${esc(subject.academicYear)}</span>` : ""}
        </div>
      </div>
    `;
  } else if (activeTab === "units") {
    const unitsHtml = (subject.units || [])
      .map((u, uIdx) => {
        const topics = u.topics || [];
        const doneCount = topics.filter((t) => t.completed).length;
        const unitDone = (topics.length > 0 && doneCount === topics.length) || (topics.length === 0 && u.completedManual);
        return `
          <div class="unit-card">
            <div class="unit-header">
              <div class="unit-title-row">
                <input type="checkbox" data-toggle-unit="${esc(u.id)}" ${unitDone ? "checked" : ""} aria-label="Mark unit completed" />
                <h4>Unit ${uIdx + 1}: ${esc(u.title)}</h4>
                <span class="badge ${unitDone ? "badge-success" : "badge-neutral"}">${doneCount}/${topics.length} topics</span>
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-ghost btn-sm" data-edit-unit="${esc(u.id)}">Edit</button>
                <button type="button" class="btn btn-ghost btn-sm text-error-hover" data-delete-unit="${esc(u.id)}">Delete</button>
              </div>
            </div>
            <div class="topic-list">
              ${
                topics.length
                  ? topics
                      .map(
                        (t) => `
                  <div class="topic-item ${t.completed ? "is-done" : ""}">
                    <label>
                      <input type="checkbox" data-toggle-topic="${esc(t.id)}" data-unit-id="${esc(u.id)}" ${t.completed ? "checked" : ""} />
                      <span>${esc(t.title)}</span>
                    </label>
                    <div style="display:flex;gap:4px;">
                      <button type="button" class="btn btn-ghost btn-sm" data-quiz-topic="${esc(t.id)}" data-unit-id="${esc(u.id)}">Quiz</button>
                      <button type="button" class="btn btn-ghost btn-sm" data-edit-topic="${esc(t.id)}" data-unit-id="${esc(u.id)}">Edit</button>
                      <button type="button" class="btn btn-ghost btn-sm text-error-hover" data-delete-topic="${esc(t.id)}" data-unit-id="${esc(u.id)}">&times;</button>
                    </div>
                  </div>`
                      )
                      .join("")
                  : `<p style="font-size:12.5px;color:var(--color-text-secondary);padding:4px 2px;">No topics in this unit yet.</p>`
              }
            </div>
            <div class="inline-add-row">
              <input type="text" class="text-input" data-new-topic-input="${esc(u.id)}" placeholder="Add a topic (e.g., ACID Properties)..." />
              <button type="button" class="btn btn-secondary btn-sm" data-add-topic-btn="${esc(u.id)}">+ Topic</button>
            </div>
          </div>
        `;
      })
      .join("");

    bodyHtml = `
      <div class="card" style="margin-bottom:16px;">
        <div class="inline-add-row">
          <input type="text" id="new-unit-input" class="text-input" placeholder="Add a new unit (e.g., Normalization)..." />
          <button type="button" class="btn btn-primary" id="add-unit-btn">+ Add Unit</button>
        </div>
      </div>
      ${
        unitsHtml ||
        `<div class="empty-state"><h3>No units added yet.</h3><p>Create units and topics to organize your syllabus and track completion automatically.</p></div>`
      }
    `;
  } else if (activeTab === "materials") {
    const unitOptions = (subject.units || [])
      .map((u, i) => `<option value="${esc(u.id)}">Unit ${i + 1}: ${esc(u.title)}</option>`)
      .join("");

    const matListHtml = materials.length
      ? materials
          .map((m) => {
            const unit = (subject.units || []).find((u) => u.id === m.unitId);
            return `
              <div class="material-row">
                <div class="material-info">
                  <strong>${esc(m.title)}</strong>
                  <span>${esc(m.type.toUpperCase())} &bull; ${m.wordCount ? `${m.wordCount} words` : "No text"} ${unit ? `&bull; ${esc(unit.title)}` : ""} &bull; Added ${fmtDate(m.createdAt)}</span>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-secondary btn-sm" data-use-material="${esc(m.id)}">Generate Quiz</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-view-material="${esc(m.id)}">View</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-rename-material="${esc(m.id)}">Rename</button>
                  <button type="button" class="btn btn-ghost btn-sm text-error-hover" data-delete-material="${esc(m.id)}">Delete</button>
                </div>
              </div>
            `;
          })
          .join("")
      : `<div class="empty-state"><h3>No study materials yet.</h3><p>Upload a typed PDF or save text notes for this subject. Files are stored privately in IndexedDB.</p></div>`;

    bodyHtml = `
      <div class="card" style="margin-bottom:16px;">
        <h3 class="card-title" style="margin-bottom:10px;">Add Study Material</h3>
        <div class="form-grid cols-2" style="margin-bottom:10px;">
          <div class="form-field">
            <label for="mat-title-input">Material Title</label>
            <input type="text" id="mat-title-input" class="text-input" placeholder="e.g., Unit 1 Lecture Notes" />
          </div>
          <div class="form-field">
            <label for="mat-unit-select">Associate with Unit (optional)</label>
            <select id="mat-unit-select" class="select-input">
              <option value="">General / All Units</option>
              ${unitOptions}
            </select>
          </div>
        </div>
        <div class="form-field" style="margin-bottom:10px;">
          <label for="mat-text-input">Paste Text Notes (or upload a PDF below)</label>
          <textarea id="mat-text-input" class="text-input" placeholder="Paste typed notes here..."></textarea>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
          <button type="button" class="btn btn-primary btn-sm" id="save-text-material-btn">Save Text Note</button>
          <input type="file" id="subject-pdf-input" accept="application/pdf,.pdf" class="sr-only" />
          <button type="button" class="btn btn-secondary btn-sm" id="upload-subject-pdf-btn">Upload Typed PDF</button>
          <span id="subject-mat-status" style="font-size:12.5px;color:var(--color-text-secondary);"></span>
        </div>
      </div>
      ${matListHtml}
    `;
  } else if (activeTab === "practice") {
    bodyHtml = `
      <div class="pillar-grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));">
        <div class="pillar-card">
          <h3>Subject-wise Quiz</h3>
          <p>Generate a quiz across this entire subject using your saved materials or custom notes.</p>
          <button type="button" class="btn btn-primary btn-sm" data-launch-subject-practice="quiz">Generate Subject Quiz</button>
        </div>
        <div class="pillar-card">
          <h3>Mock Examination</h3>
          <p>Take a timed exam-style simulation with a question palette and mark-for-review.</p>
          <button type="button" class="btn btn-secondary btn-sm" data-launch-subject-practice="mock">Start Mock Exam</button>
        </div>
        <div class="pillar-card">
          <h3>Flashcard Review</h3>
          <p>Review key concepts from this subject using 3D flip cards and active recall.</p>
          <button type="button" class="btn btn-secondary btn-sm" data-launch-subject-practice="flashcard">Practice Flashcards</button>
        </div>
      </div>
      <div class="card">
        <h3 class="card-title" style="margin-bottom:10px;">Previous Attempts for ${esc(subject.name)}</h3>
        ${
          history.length
            ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Title</th><th>Score</th><th>Accuracy</th><th>Date</th></tr></thead><tbody>${history
                .map((h) => `<tr><td>${esc(h.title)}</td><td>${h.score}/${h.total}</td><td>${h.accuracy}%</td><td>${fmtDate(h.createdAt)}</td></tr>`)
                .join("")}</tbody></table></div>`
            : `<p class="chart-empty">No quiz attempts for this subject yet.</p>`
        }
      </div>
    `;
  } else if (activeTab === "progress") {
    const unitBars = (subject.units || []).map((u, i) => {
      const topics = u.topics || [];
      const done = topics.filter((t) => t.completed).length;
      const pct = topics.length ? Math.round((done / topics.length) * 100) : u.completedManual ? 100 : 0;
      return { label: `Unit ${i + 1}: ${u.title}`, value: pct, meta: `${done}/${topics.length} topics` };
    });

    bodyHtml = `
      <div class="kpi-grid">
        <div class="kpi-card"><span class="kpi-label">Total Topics</span><strong class="kpi-value">${stats.totalTopics}</strong></div>
        <div class="kpi-card"><span class="kpi-label">Completed</span><strong class="kpi-value">${stats.completedTopics}</strong></div>
        <div class="kpi-card"><span class="kpi-label">Pending</span><strong class="kpi-value">${stats.pendingTopics}</strong></div>
        <div class="kpi-card"><span class="kpi-label">Quiz Accuracy</span><strong class="kpi-value">${history.length ? `${avgAcc}%` : "—"}</strong></div>
      </div>
      <div class="card">
        <h3 class="card-title" style="margin-bottom:14px;">Unit-wise Completion</h3>
        ${renderHorizontalBarChart(unitBars)}
      </div>
    `;
  }

  return `
    <div class="page-header">
      <div>
        <button type="button" class="btn btn-ghost btn-sm" data-nav="subjects" style="padding-left:0;margin-bottom:4px;">&larr; Back to My Subjects</button>
        <h2 class="page-title">${esc(subject.name)}</h2>
        <p class="page-subtitle">${esc(subject.code || "No code")} &bull; ${esc(subject.course)} &bull; Semester ${esc(subject.semester)} &bull; ${stats.completionPct}% complete</p>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" data-edit-subject="${esc(subject.id)}">Edit Subject</button>
    </div>

    <div class="tabs-bar" role="tablist">
      ${tabs.map(([id, label]) => `<button type="button" class="tab-btn ${activeTab === id ? "is-active" : ""}" data-subject-tab="${id}" role="tab" aria-selected="${activeTab === id}">${label}</button>`).join("")}
    </div>

    ${bodyHtml}
  `;
}

/* ================================================================
   2C. PREPARE: STUDY MATERIALS HUB
   ================================================================ */
export function renderAllMaterialsView(materials = [], search = "") {
  const subjects = getSubjects();
  const filtered = materials.filter(
    (m) => !search || m.title.toLowerCase().includes(search.toLowerCase()) || (m.fileName || "").toLowerCase().includes(search.toLowerCase())
  );

  return `
    <div class="page-header">
      <div>
        <h2 class="page-title">Study Materials</h2>
        <p class="page-subtitle">All uploaded PDFs and saved text notes across your subjects (stored privately in IndexedDB).</p>
      </div>
      <button type="button" class="btn btn-primary" data-nav="subjects">Open Subject to Upload</button>
    </div>
    ${renderAllowanceStrip("pdfAnalysis", "PDF Analyses")}
    <div class="toolbar">
      <input type="search" id="all-materials-search" class="text-input" placeholder="Search materials..." value="${esc(search)}" />
    </div>
    ${
      filtered.length
        ? filtered
            .map((m) => {
              const sub = subjects.find((s) => s.id === m.subjectId);
              return `
                <div class="material-row">
                  <div class="material-info">
                    <strong>${esc(m.title)}</strong>
                    <span>${esc(m.type.toUpperCase())} &bull; ${sub ? esc(sub.name) : "Unassigned"} &bull; ${m.wordCount || 0} words &bull; ${fmtDate(m.createdAt)}</span>
                  </div>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-secondary btn-sm" data-use-material="${esc(m.id)}">Generate Quiz</button>
                    <button type="button" class="btn btn-ghost btn-sm" data-view-material="${esc(m.id)}">View</button>
                    <button type="button" class="btn btn-ghost btn-sm text-error-hover" data-delete-material="${esc(m.id)}">Delete</button>
                  </div>
                </div>
              `;
            })
            .join("")
        : `<div class="empty-state"><h3>No study materials saved yet.</h3><p>Open any subject and upload a typed PDF or save text notes.</p><button type="button" class="btn btn-primary" data-nav="subjects">Go to My Subjects</button></div>`
    }
  `;
}

/* ================================================================
   2D. PREPARE: STUDY PLANNER
   ================================================================ */
export function renderPlannerView() {
  const tasks = getPlannerTasks();
  const subjects = getSubjects();
  const pending = tasks.filter((t) => !t.completed).length;

  return `
    <div class="page-header">
      <div>
        <h2 class="page-title">Study Planner</h2>
        <p class="page-subtitle">Plan upcoming revisions, units, and mock tests. ${pending} pending task(s).</p>
      </div>
    </div>
    <div class="card" style="margin-bottom:16px;">
      <div class="form-grid cols-2" style="margin-bottom:10px;">
        <div class="form-field">
          <label for="planner-title-input">Task Title</label>
          <input type="text" id="planner-title-input" class="text-input" placeholder="e.g., Revise DBMS Normalization" />
        </div>
        <div class="form-field">
          <label for="planner-subject-select">Subject</label>
          <select id="planner-subject-select" class="select-input">
            <option value="">General</option>
            ${subjects.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("")}
          </select>
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
        <input type="date" id="planner-date-input" class="select-input" />
        <button type="button" class="btn btn-primary btn-sm" id="add-planner-task-btn">+ Add Task</button>
      </div>
    </div>
    <div class="card">
      ${
        tasks.length
          ? `<div class="topic-list">${tasks
              .map(
                (t) => `
                <div class="topic-item ${t.completed ? "is-done" : ""}">
                  <label>
                    <input type="checkbox" data-toggle-planner="${esc(t.id)}" ${t.completed ? "checked" : ""} />
                    <span><strong>${esc(t.title)}</strong> <small style="color:var(--color-text-secondary);">(${esc(t.subjectName)}${t.dueDate ? ` • Due ${esc(t.dueDate)}` : ""})</small></span>
                  </label>
                  <button type="button" class="btn btn-ghost btn-sm text-error-hover" data-delete-planner="${esc(t.id)}">&times;</button>
                </div>`
              )
              .join("")}</div>`
          : `<div class="empty-state"><h3>Your study planner is empty.</h3><p>Add revision goals or upcoming exam deadlines to stay organized.</p></div>`
      }
    </div>
  `;
}

/* ================================================================
   3. PRACTICE: QUICK / TOPIC / SUBJECT / MOCK LAUNCHERS & HISTORY
   ================================================================ */
export function renderPracticeLauncherView(modeType = "quick-quiz") {
  const subjects = getSubjects();
  const titles = {
    "quick-quiz": ["Quick Quiz", "Select a subject or jump straight to the AI Study Generator."],
    "topic-quiz": ["Topic-wise Quiz", "Pick a specific unit and topic to practice focused questions."],
    "subject-quiz": ["Subject-wise Quiz", "Generate exam practice covering an entire subject."],
    "mock-exam": ["Mock Examination", "Realistic timed examination with question palette, mark for review, and auto-submit."]
  };
  const [heading, subtitle] = titles[modeType] || titles["quick-quiz"];

  return `
    <div class="page-header">
      <div>
        <h2 class="page-title">${heading}</h2>
        <p class="page-subtitle">${subtitle}</p>
      </div>
      <button type="button" class="btn btn-secondary" data-nav="ai-generator">Paste Notes Directly</button>
    </div>

    ${modeType === "mock-exam" ? renderAllowanceStrip("mockTests", "Mock Examinations") : renderAllowanceStrip("aiQuiz", "AI Quiz Generations")}

    <div class="card">
      <div class="form-grid cols-2" style="margin-bottom:14px;">
        <div class="form-field">
          <label for="prac-subject-select">Subject</label>
          <select id="prac-subject-select" class="select-input">
            <option value="">General Notes / Sample Biology</option>
            ${subjects.map((s) => `<option value="${esc(s.id)}">${esc(s.name)} (Sem ${s.semester})</option>`).join("")}
          </select>
        </div>
        <div class="form-field">
          <label for="prac-count-select">Number of Questions</label>
          <select id="prac-count-select" class="select-input">
            <option value="5">5 Questions</option>
            <option value="10" selected>10 Questions</option>
            <option value="15">15 Questions</option>
          </select>
        </div>
        <div class="form-field">
          <label for="prac-difficulty-select">Difficulty</label>
          <select id="prac-difficulty-select" class="select-input">
            <option value="direct">Direct (Fact-based)</option>
            <option value="exam">Exam-Level (Conceptual)</option>
          </select>
        </div>
        ${
          modeType === "mock-exam"
            ? `<div class="form-field"><label for="prac-duration-select">Timer Duration</label><select id="prac-duration-select" class="select-input"><option value="5">5 Minutes</option><option value="10" selected>10 Minutes</option><option value="15">15 Minutes</option><option value="20">20 Minutes</option></select></div>`
            : `<div class="form-field"><label for="prac-type-select">Question Mode</label><select id="prac-type-select" class="select-input"><option value="mcq">Multiple Choice (MCQ)</option><option value="assertion_reason">Assertion-Reason</option></select></div>`
        }
      </div>
      <div class="form-field" style="margin-bottom:14px;">
        <label for="prac-unit-select">Unit / Topic Focus (optional)</label>
        <select id="prac-unit-select" class="select-input">
          <option value="">All units / General</option>
        </select>
      </div>
      <div class="form-field" style="margin-bottom:14px;">
        <label for="prac-notes-input">Source Notes (optional — auto-fills from saved subject materials if left blank)</label>
        <textarea id="prac-notes-input" class="text-input" placeholder="Paste topic notes here (50+ words) or leave blank to use saved subject materials / sample notes..."></textarea>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button type="button" class="btn btn-primary" id="start-practice-launcher-btn" data-launch-type="${modeType}">
          ${modeType === "mock-exam" ? "Start Timed Mock Exam" : "Generate & Start Quiz"}
        </button>
      </div>
    </div>
  `;
}

export function renderHistoryView() {
  const history = getQuizHistory();
  return `
    <div class="page-header">
      <div>
        <h2 class="page-title">Quiz History</h2>
        <p class="page-subtitle">Review your past attempts, accuracy, and time taken.</p>
      </div>
      <button type="button" class="btn btn-primary" data-nav="quick-quiz">Start New Quiz</button>
    </div>
    ${
      history.length
        ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Quiz Title</th><th>Subject</th><th>Mode</th><th>Score</th><th>Accuracy</th><th>Time</th><th>Date</th><th>Action</th></tr></thead><tbody>
          ${history
            .map(
              (h) => `
              <tr>
                <td><strong>${esc(h.title)}</strong></td>
                <td>${esc(h.subjectName || "General Notes")}</td>
                <td>${esc(h.mode === "mock" ? "Mock Exam" : h.mode === "assertion_reason" ? "A-R" : "MCQ")}</td>
                <td>${h.score} / ${h.total}</td>
                <td><span class="badge ${h.accuracy >= 75 ? "badge-success" : h.accuracy >= 50 ? "badge-primary" : "badge-neutral"}">${h.accuracy}%</span></td>
                <td>${h.timeTakenSec ? fmtDuration(h.timeTakenSec) : "—"}</td>
                <td>${fmtDate(h.createdAt)}</td>
                <td><button type="button" class="btn btn-secondary btn-sm" data-review-history="${esc(h.id)}">View Result</button></td>
              </tr>`
            )
            .join("")}
        </tbody></table></div>`
        : `<div class="empty-state"><h3>No quiz attempts yet.</h3><p>Start your first quiz to build your exam preparation history.</p><button type="button" class="btn btn-primary" data-nav="ai-generator">Generate Quiz</button></div>`
    }
  `;
}

/* ================================================================
   4. IMPROVE: ANALYTICS, MISTAKES, WEAK TOPICS, REVISION, RECS
   ================================================================ */
function computeAnalyticsData() {
  const history = getQuizHistory();
  const totalQuizzes = history.length;
  const totalQuestions = history.reduce((s, h) => s + (h.total || 0), 0);
  const totalCorrect = history.reduce((s, h) => s + (h.correct || 0), 0);
  const overallAccuracy = totalQuestions ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
  const avgScore = totalQuizzes ? (totalCorrect / totalQuizzes).toFixed(1) : "0";
  const bestAccuracy = totalQuizzes ? Math.max(...history.map((h) => h.accuracy || 0)) : 0;

  const subjectMap = new Map();
  const topicMap = new Map();
  history.forEach((h) => {
    const sKey = h.subjectName || "General Notes";
    const sEntry = subjectMap.get(sKey) || { label: sKey, correct: 0, total: 0, attempts: 0 };
    sEntry.correct += h.correct || 0;
    sEntry.total += h.total || 0;
    sEntry.attempts += 1;
    subjectMap.set(sKey, sEntry);

    if (h.topicTitle) {
      const tKey = `${sKey} – ${h.topicTitle}`;
      const tEntry = topicMap.get(tKey) || { label: tKey, correct: 0, total: 0, attempts: 0 };
      tEntry.correct += h.correct || 0;
      tEntry.total += h.total || 0;
      tEntry.attempts += 1;
      topicMap.set(tKey, tEntry);
    }
  });

  const subjectRows = [...subjectMap.values()].map((e) => ({
    label: e.label,
    value: e.total ? Math.round((e.correct / e.total) * 100) : 0,
    meta: `(${e.attempts} quiz${e.attempts > 1 ? "zes" : ""})`
  }));

  const topicRows = [...topicMap.values()].map((e) => ({
    label: e.label,
    accuracy: e.total ? Math.round((e.correct / e.total) * 100) : 0,
    attempts: e.attempts,
    total: e.total
  }));

  const trendPoints = history
    .slice(0, 10)
    .reverse()
    .map((h, i) => ({ label: h.title || `Quiz ${i + 1}`, accuracy: h.accuracy || 0 }));

  return { totalQuizzes, overallAccuracy, avgScore, bestAccuracy, subjectRows, topicRows, trendPoints };
}

export function renderAnalyticsView() {
  const data = computeAnalyticsData();
  const sub = getSubscription();
  const plan = getPlanConfig(sub.effectivePlan || sub.plan);

  return `
    <div class="page-header">
      <div>
        <h2 class="page-title">Performance Analytics</h2>
        <p class="page-subtitle">Real insights calculated solely from your completed quiz attempts.</p>
      </div>
      <button type="button" class="btn btn-primary" data-nav="subject-quiz">Take a Quiz</button>
    </div>

    ${
      data.totalQuizzes === 0
        ? `<div class="empty-state"><h3>Your performance insights will appear after you complete quizzes.</h3><p>Take your first quiz to unlock real accuracy charts and trends.</p><button type="button" class="btn btn-primary" data-nav="ai-generator">Start Your First Quiz</button></div>`
        : `
        <div class="kpi-grid">
          <div class="kpi-card"><span class="kpi-label">Total Quizzes</span><strong class="kpi-value">${data.totalQuizzes}</strong></div>
          <div class="kpi-card"><span class="kpi-label">Average Correct</span><strong class="kpi-value">${data.avgScore}</strong></div>
          <div class="kpi-card"><span class="kpi-label">Overall Accuracy</span><strong class="kpi-value">${data.overallAccuracy}%</strong></div>
          <div class="kpi-card"><span class="kpi-label">Best Performance</span><strong class="kpi-value">${data.bestAccuracy}%</strong></div>
        </div>
        <div class="two-col-grid">
          <div class="card">
            <h3 class="card-title" style="margin-bottom:14px;">Recent Accuracy Trend</h3>
            ${renderTrendChart(data.trendPoints)}
          </div>
          <div class="card">
            <h3 class="card-title" style="margin-bottom:14px;">Subject-wise Accuracy</h3>
            ${renderHorizontalBarChart(data.subjectRows)}
          </div>
        </div>
        ${
          !plan.limits.detailedAnalytics
            ? `<div class="allowance-strip" style="margin-top:16px;"><div><strong>Basic Analytics active.</strong> Upgrade to NoteQuiz Plus (₹99/mo) for deeper unit &amp; topic breakdowns.</div><button type="button" class="btn btn-secondary btn-sm" data-nav="subscription">Explore Plus</button></div>`
            : ""
        }
      `
    }
  `;
}

export function renderMistakesView({ search = "", subjectFilter = "" } = {}) {
  const all = getMistakes();
  const limitInfo = canUseFeature("mistakesLimit");
  const visibleLimit = limitInfo.limit;
  const subjects = [...new Set(all.map((m) => m.subjectName).filter(Boolean))];

  const filtered = all.filter((m) => {
    const matchSearch =
      !search ||
      m.question.toLowerCase().includes(search.toLowerCase()) ||
      (m.topicTitle || "").toLowerCase().includes(search.toLowerCase());
    const matchSub = !subjectFilter || m.subjectName === subjectFilter;
    return matchSearch && matchSub;
  });

  const shown = filtered.slice(0, visibleLimit);
  const lockedCount = Math.max(0, filtered.length - shown.length);

  return `
    <div class="page-header">
      <div>
        <h2 class="page-title">Smart Mistake Notebook</h2>
        <p class="page-subtitle">Automatically records incorrect answers from your quizzes so you never repeat them.</p>
      </div>
      ${shown.length ? `<button type="button" class="btn btn-primary" id="practice-mistakes-btn">Practice Mistakes Again (${shown.length})</button>` : ""}
    </div>

    ${renderAllowanceStrip("mistakesLimit", "Smart Mistake Notebook")}

    <div class="toolbar">
      <input type="search" id="mistake-search-input" class="text-input" placeholder="Search question or topic..." value="${esc(search)}" />
      <select id="mistake-subject-filter" class="select-input">
        <option value="">All Subjects</option>
        ${subjects.map((s) => `<option value="${esc(s)}" ${s === subjectFilter ? "selected" : ""}>${esc(s)}</option>`).join("")}
      </select>
    </div>

    ${
      shown.length
        ? shown
            .map(
              (m) => `
              <div class="mistake-card ${m.reviewed ? "is-reviewed" : ""}">
                <div class="mistake-meta">
                  <span class="badge badge-neutral">${esc(m.subjectName)}</span>
                  ${m.topicTitle ? `<span class="badge badge-primary">${esc(m.topicTitle)}</span>` : ""}
                  <span class="badge ${m.reviewed ? "badge-success" : "badge-neutral"}">${m.reviewed ? "Reviewed" : "Needs Review"}</span>
                </div>
                <p class="mistake-q">${esc(m.question)}</p>
                <div class="mistake-answers">
                  <div class="ans-wrong"><strong>Your Answer:</strong> ${esc(m.selectedAnswer || "Unattempted")}</div>
                  <div class="ans-right"><strong>Correct Answer:</strong> ${esc(m.correctAnswer)}</div>
                </div>
                ${m.explanation ? `<p style="font-size:13px;color:var(--color-text-secondary);margin-bottom:10px;">${esc(m.explanation)}</p>` : ""}
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-secondary btn-sm" data-toggle-mistake="${esc(m.id)}" data-next-state="${!m.reviewed}">
                    ${m.reviewed ? "Mark Unreviewed" : "Mark as Reviewed"}
                  </button>
                  <button type="button" class="btn btn-ghost btn-sm text-error-hover" data-delete-mistake="${esc(m.id)}">Remove</button>
                </div>
              </div>`
            )
            .join("")
        : `<div class="empty-state"><h3>No mistakes recorded yet.</h3><p>Complete a quiz and any incorrect or unattempted questions will appear here automatically.</p><button type="button" class="btn btn-primary" data-nav="subject-quiz">Start a Quiz</button></div>`
    }
    ${lockedCount > 0 ? `<div class="allowance-strip is-exhausted"><div><strong>${lockedCount} more mistake(s)</strong> saved beyond your Free limit of ${visibleLimit}. Upgrade to NoteQuiz Plus to unlock all.</div><button type="button" class="btn btn-primary btn-sm" data-nav="subscription">View Plans</button></div>` : ""}
  `;
}

export function renderWeakTopicsView() {
  const data = computeAnalyticsData();
  const eligible = data.topicRows.filter((t) => t.attempts >= 2 || t.total >= 3);
  const weak = eligible.filter((t) => t.accuracy < 65).sort((a, b) => a.accuracy - b.accuracy);
  const strong = eligible.filter((t) => t.accuracy >= 65).sort((a, b) => b.accuracy - a.accuracy);

  return `
    <div class="page-header">
      <div>
        <h2 class="page-title">Weak Topic Detection</h2>
        <p class="page-subtitle">Identifies topics where accuracy falls below 65% based on sufficient quiz attempts.</p>
      </div>
    </div>
    ${
      data.subjectRows.length === 0
        ? `<div class="empty-state"><h3>Not enough data yet.</h3><p>Attempt at least 2 quizzes on a topic (or 3+ questions) before NoteQuiz classifies it as weak or strong.</p><button type="button" class="btn btn-primary" data-nav="topic-quiz">Start Topic-wise Quiz</button></div>`
        : `
        <div class="card" style="margin-bottom:16px;">
          <h3 class="card-title" style="margin-bottom:12px;">Topics Needing Attention</h3>
          ${
            weak.length
              ? renderHorizontalBarChart(weak.map((w) => ({ label: w.label, value: w.accuracy, meta: `(${w.total} Qs)` })))
              : `<p class="chart-empty">${eligible.length ? "Great job! No weak topics detected below 65% accuracy." : "Not enough topic-level data yet — keep attempting topic-wise quizzes."}</p>`
          }
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:12px;">Subject Accuracy Overview</h3>
          ${renderHorizontalBarChart(data.subjectRows)}
          ${strong.length ? `<h4 style="margin:16px 0 8px;font-size:14px;">Strong Topics</h4>${renderHorizontalBarChart(strong.map((s) => ({ label: s.label, value: s.accuracy, meta: `(${s.total} Qs)` })))}` : ""}
        </div>
      `
    }
  `;
}

export function renderSmartRevisionView() {
  const mistakes = getMistakes().filter((m) => !m.reviewed);
  const subjects = getSubjects();
  const pendingTopics = [];
  subjects.forEach((s) => {
    (s.units || []).forEach((u) => {
      (u.topics || []).filter((t) => !t.completed).forEach((t) => {
        pendingTopics.push({ subject: s.name, subjectId: s.id, unit: u.title, topic: t.title });
      });
    });
  });

  return `
    <div class="page-header">
      <div>
        <h2 class="page-title">Smart Revision</h2>
        <p class="page-subtitle">Your focused revision queue based on unreviewed mistakes and pending syllabus topics.</p>
      </div>
      <button type="button" class="btn btn-primary" data-nav="mistakes">Review Mistakes</button>
    </div>
    <div class="two-col-grid">
      <div class="card">
        <h3 class="card-title" style="margin-bottom:10px;">Unreviewed Mistakes (${mistakes.length})</h3>
        ${
          mistakes.length
            ? mistakes.slice(0, 5).map((m) => `<div class="rec-item"><div><strong>${esc(m.topicTitle || m.subjectName)}</strong><p style="font-size:12.5px;color:var(--color-text-secondary);">${esc(m.question.slice(0, 90))}${m.question.length > 90 ? "..." : ""}</p></div><button type="button" class="btn btn-secondary btn-sm" data-nav="mistakes">Review</button></div>`).join("")
            : `<p class="chart-empty">No unreviewed mistakes right now.</p>`
        }
      </div>
      <div class="card">
        <h3 class="card-title" style="margin-bottom:10px;">Pending Syllabus Topics (${pendingTopics.length})</h3>
        ${
          pendingTopics.length
            ? pendingTopics.slice(0, 6).map((p) => `<div class="rec-item"><div><strong>${esc(p.topic)}</strong><p style="font-size:12.5px;color:var(--color-text-secondary);">${esc(p.subject)} &bull; ${esc(p.unit)}</p></div><button type="button" class="btn btn-secondary btn-sm" data-open-subject="${esc(p.subjectId)}">Open</button></div>`).join("")
            : `<p class="chart-empty">All added syllabus topics are completed (or add topics inside My Subjects).</p>`
        }
      </div>
    </div>
  `;
}

export function renderRecommendationsView() {
  const history = getQuizHistory();
  const mistakes = getMistakes().filter((m) => !m.reviewed);
  const subjects = getSubjects();
  const recs = [];

  if (subjects.length === 0) {
    recs.push({ title: "Organize your first academic subject", desc: "Create a subject with units & topics to unlock subject-wise progress tracking.", action: "subjects", label: "Add Subject" });
  }
  if (history.length === 0) {
    recs.push({ title: "Attempt your first quiz", desc: "Run a quick 5-question quiz from your notes to generate real performance analytics.", action: "ai-generator", label: "Generate Quiz" });
  }
  if (mistakes.length > 0) {
    recs.push({ title: `Re-practice ${mistakes.length} unreviewed mistake(s)`, desc: "Retrying wrong answers strengthens long-term exam recall faster than passive rereading.", action: "mistakes", label: "Open Notebook" });
  }
  const lowQuiz = history.find((h) => h.accuracy < 60);
  if (lowQuiz) {
    recs.push({ title: `Revise "${lowQuiz.title}" (${lowQuiz.accuracy}% accuracy)`, desc: `Your recent attempt in ${lowQuiz.subjectName} scored below 60%. Review flashcards and retry.`, action: "history", label: "Review Attempt" });
  }
  subjects.forEach((s) => {
    const st = computeSubjectStats(s);
    if (st.pendingTopics > 0 && recs.length < 6) {
      recs.push({ title: `Complete ${st.pendingTopics} pending topic(s) in ${s.name}`, desc: `Current syllabus completion: ${st.completionPct}%.`, action: `subject:${s.id}`, label: "Open Subject" });
    }
  });

  return `
    <div class="page-header">
      <div>
        <h2 class="page-title">Improvement Recommendations</h2>
        <p class="page-subtitle">Actionable next steps grounded strictly in your actual NoteQuiz activity.</p>
      </div>
    </div>
    ${recs
      .map(
        (r) => `
      <div class="rec-item">
        <div>
          <strong>${esc(r.title)}</strong>
          <p style="font-size:13px;color:var(--color-text-secondary);">${esc(r.desc)}</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" ${r.action.startsWith("subject:") ? `data-open-subject="${esc(r.action.slice(8))}"` : `data-nav="${esc(r.action)}"`}>${esc(r.label)}</button>
      </div>`
      )
      .join("")}
  `;
}

/* ================================================================
   5. SUBSCRIPTION & PRICING (TRY BEFORE YOU BUY)
   ================================================================ */
export function renderSubscriptionView() {
  const sub = getSubscription();
  const activePlan = getPlanConfig(sub.effectivePlan || sub.plan);
  const usageRows = ["aiQuiz", "pdfAnalysis", "mockTests", "flashcards", "mistakesLimit", "revisionExports"].map((k) => {
    const info = canUseFeature(k);
    const pct = info.limit ? Math.min(100, Math.round((info.used / info.limit) * 100)) : 0;
    return { label: FEATURE_LABELS[k], value: pct, meta: `(${info.used} / ${info.limit})` };
  });

  return `
    <div class="page-header">
      <div>
        <h2 class="page-title">Choose Your NoteQuiz Plan</h2>
        <p class="page-subtitle">Find the right tools to prepare, practice and improve your academic performance. Try every core tool free before upgrading.</p>
      </div>
    </div>

    <!-- Current Plan Summary -->
    <div class="card" style="margin-bottom:20px;">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px;">
        <div>
          <span class="badge badge-primary">Current Plan</span>
          <h3 style="font-size:20px;font-weight:800;margin-top:6px;">${esc(activePlan.name)} ${sub.isDemo ? '<span class="badge badge-neutral">Demo Mode</span>' : ""}</h3>
          <p style="font-size:13px;color:var(--color-text-secondary);margin-top:4px;">
            Status: <strong>${esc(sub.status === "cancelled_at_period_end" ? "Active (Cancels at period end)" : sub.status)}</strong>
            ${sub.expiryDate ? ` &bull; Valid until ${fmtDate(sub.expiryDate)}` : ` &bull; Monthly allowance resets ${getNextMonthResetDate()}`}
          </p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary btn-sm" id="open-pro-key-modal-btn">Enter Signed Pro Key</button>
          ${sub.plan !== "free" && !sub.cancelAtPeriodEnd ? `<button type="button" class="btn btn-ghost btn-sm text-error-hover" id="cancel-demo-sub-btn">Cancel Subscription</button>` : ""}
        </div>
      </div>
    </div>

    <!-- Demo Payment Notice -->
    <div class="allowance-strip is-exhausted" style="margin-bottom:20px;">
      <div>
        <strong>Demo Subscription Mode (Phase 1):</strong> Real Razorpay backend verification &amp; webhooks are not connected yet. Selecting a paid plan below previews the experience locally with <strong>no real charge</strong>.
      </div>
    </div>

    <!-- 3 Pricing Cards -->
    <div class="plans-grid-3">
      ${PLAN_ORDER.map((id) => {
        const p = PLANS[id];
        const isCurrent = (sub.effectivePlan || sub.plan) === id;
        return `
          <div class="plan-card ${p.recommended ? "is-recommended" : ""}">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <h3 style="font-size:18px;font-weight:800;">${esc(p.name)}</h3>
              ${p.recommended ? `<span class="badge badge-pro">Recommended</span>` : isCurrent ? `<span class="badge badge-success">Active</span>` : ""}
            </div>
            <div class="pricing-price">${p.currency}${p.price}<span> ${esc(p.billingPeriod)}</span></div>
            <p class="pricing-desc">${esc(p.description)}</p>
            <ul class="plan-feature-list">
              ${p.highlights.map((h) => `<li>${esc(h)}</li>`).join("")}
            </ul>
            <button type="button" class="btn ${p.recommended ? "btn-primary" : "btn-secondary"} btn-full" data-select-plan="${p.id}" ${isCurrent ? "disabled" : ""}>
              ${isCurrent ? "Current Plan" : esc(p.ctaLabel)}
            </button>
          </div>
        `;
      }).join("")}
    </div>

    <!-- Usage Overview -->
    <div class="card" style="margin-bottom:20px;">
      <h3 class="card-title" style="margin-bottom:14px;">Monthly Usage Overview</h3>
      ${renderHorizontalBarChart(usageRows)}
    </div>

    <!-- Comparison Table -->
    <div class="card" style="margin-bottom:20px;">
      <h3 class="card-title" style="margin-bottom:14px;">Plan Comparison</h3>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead><tr><th>Feature</th><th>Free (₹0)</th><th>NoteQuiz Plus (₹99/mo)</th><th>NoteQuiz Pro (₹199/mo)</th></tr></thead>
          <tbody>
            ${COMPARISON_ROWS.map((r) => `<tr><td><strong>${esc(r.feature)}</strong></td><td>${esc(r.free)}</td><td>${esc(r.plus)}</td><td>${esc(r.pro)}</td></tr>`).join("")}
          </tbody>
        </table>
      </div>
    </div>

    <!-- Billing History -->
    <div class="card" style="margin-bottom:20px;">
      <h3 class="card-title" style="margin-bottom:12px;">Billing &amp; Plan History</h3>
      ${
        sub.billingHistory.length
          ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Plan</th><th>Amount</th><th>Status</th></tr></thead><tbody>${sub.billingHistory
              .map((b) => `<tr><td>${fmtDate(b.date)}</td><td>${esc(b.planName)}</td><td>₹${esc(b.amount)}</td><td>${esc(b.status)}</td></tr>`)
              .join("")}</tbody></table></div>`
          : `<p class="chart-empty">No billing records yet. You are currently on the Free Plan.</p>`
      }
    </div>

    <!-- FAQ -->
    <div class="card">
      <h3 class="card-title" style="margin-bottom:10px;">Frequently Asked Questions</h3>
      ${SUBSCRIPTION_FAQS.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}
    </div>
  `;
}

/* ================================================================
   6. PROFILE, SETTINGS & HELP
   ================================================================ */
export function renderProfileView() {
  const p = getProfile();
  return `
    <div class="page-header">
      <div>
        <h2 class="page-title">My Profile</h2>
        <p class="page-subtitle">Personalize your study workspace (stored locally in this browser).</p>
      </div>
    </div>
    <div class="card" style="max-width:720px;">
      <form id="profile-form">
        <div class="form-grid cols-2" style="margin-bottom:14px;">
          <div class="form-field"><label for="prof-name">Full Name</label><input type="text" id="prof-name" class="text-input" value="${esc(p.name)}" placeholder="Your name" /></div>
          <div class="form-field"><label for="prof-email">Email (optional)</label><input type="email" id="prof-email" class="text-input" value="${esc(p.email)}" placeholder="student@college.edu" /></div>
          <div class="form-field"><label for="prof-uni">University / College</label><input type="text" id="prof-uni" class="text-input" value="${esc(p.university)}" placeholder="e.g., KBCNMU" /></div>
          <div class="form-field"><label for="prof-course">Course</label><input type="text" id="prof-course" class="text-input" value="${esc(p.course)}" placeholder="e.g., MSc Computer Science" /></div>
          <div class="form-field"><label for="prof-sem">Current Semester</label><select id="prof-sem" class="select-input">${[1,2,3,4,5,6,7,8].map((n)=>`<option value="${n}" ${Number(p.semester)===n?"selected":""}>Semester ${n}</option>`).join("")}</select></div>
          <div class="form-field"><label for="prof-goal">Target Exam Goal</label><input type="text" id="prof-goal" class="text-input" value="${esc(p.examGoal)}" placeholder="e.g., Semester Finals / GATE / NEET" /></div>
        </div>
        <button type="submit" class="btn btn-primary">Save Profile</button>
      </form>
    </div>
  `;
}

export function renderSettingsView() {
  const prefs = getPreferences();
  return `
    <div class="page-header">
      <div>
        <h2 class="page-title">Settings</h2>
        <p class="page-subtitle">Default quiz preferences and local data controls.</p>
      </div>
    </div>
    <div class="card" style="max-width:720px;margin-bottom:16px;">
      <h3 class="card-title" style="margin-bottom:12px;">Default Practice Preferences</h3>
      <form id="settings-form">
        <div class="form-grid cols-2" style="margin-bottom:14px;">
          <div class="form-field"><label for="set-lang">Default Language</label><select id="set-lang" class="select-input"><option value="english" ${prefs.defaultLanguage==="english"?"selected":""}>English</option><option value="hindi" ${prefs.defaultLanguage==="hindi"?"selected":""}>Hindi</option><option value="hinglish" ${prefs.defaultLanguage==="hinglish"?"selected":""}>Hinglish</option></select></div>
          <div class="form-field"><label for="set-diff">Default Difficulty</label><select id="set-diff" class="select-input"><option value="direct" ${prefs.defaultDifficulty==="direct"?"selected":""}>Direct</option><option value="exam" ${prefs.defaultDifficulty==="exam"?"selected":""}>Exam-Level</option></select></div>
          <div class="form-field"><label for="set-count">Default Question Count</label><select id="set-count" class="select-input"><option value="5" ${Number(prefs.defaultCount)===5?"selected":""}>5 Questions</option><option value="10" ${Number(prefs.defaultCount)===10?"selected":""}>10 Questions</option><option value="15" ${Number(prefs.defaultCount)===15?"selected":""}>15 Questions</option></select></div>
        </div>
        <button type="submit" class="btn btn-primary">Save Preferences</button>
      </form>
    </div>
    <div class="card" style="max-width:720px;">
      <h3 class="card-title" style="margin-bottom:8px;">Data Management</h3>
      <p style="font-size:13px;color:var(--color-text-secondary);margin-bottom:14px;">Export a JSON backup of your subjects, history, mistakes, and planner tasks.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button type="button" class="btn btn-secondary" id="export-data-btn">Export Backup (JSON)</button>
        <button type="button" class="btn btn-ghost text-error-hover" id="reset-data-btn">Clear Local Study Data</button>
      </div>
    </div>
  `;
}

export function renderHelpView() {
  return `
    <div class="page-header">
      <div>
        <h2 class="page-title">Help &amp; Support</h2>
        <p class="page-subtitle">Quick answers on using NoteQuiz effectively.</p>
      </div>
    </div>
    <div class="card" style="max-width:760px;">
      <details class="faq-item" open><summary>How do I organize my syllabus?</summary><p>Go to <strong>Prepare → My Subjects</strong>, add your subject, open it, and use the <strong>Units &amp; Topics</strong> tab to build your editable syllabus.</p></details>
      <details class="faq-item"><summary>Are my PDF files uploaded to a server?</summary><p>No. PDFs are extracted privately inside your browser using PDF.js and saved locally inside IndexedDB for fast offline organization.</p></details>
      <details class="faq-item"><summary>How do I activate a live Razorpay payment gateway?</summary><p>This version is frontend-ready with demo subscription controls. Before accepting real payments, add backend authentication, Razorpay order creation, server-side signature verification, and webhook handling.</p></details>
    </div>
  `;
}
