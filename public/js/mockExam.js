/**
 * Realistic Mock Examination Engine
 * - Countdown timer (auto-submits when expired)
 * - Question palette (Current, Answered, Unanswered, Marked for Review)
 * - Next & Previous navigation preserving answers
 * - Mark for Review toggle
 * - Submit confirmation modal/banner
 * - Detailed summary: total, correct, incorrect, unattempted, score, accuracy, timeTakenSec
 */

const LETTERS = ["A", "B", "C", "D"];

function esc(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatTime(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export class MockExamPlayer {
  constructor(mountEl, { onSubmit, onExit }) {
    this.mountEl = mountEl;
    this.onSubmit = onSubmit;
    this.onExit = onExit;
    this.items = [];
    this.meta = {};
    this.currentIndex = 0;
    this.answers = {}; // { idx: optionIdx }
    this.marked = new Set();
    this.durationSec = 600;
    this.remainingSec = 600;
    this.startedAt = 0;
    this.timerId = null;
    this.confirmingSubmit = false;
    this.submitted = false;
  }

  start({ items, durationMinutes = 10, meta = {} }) {
    this.destroy();
    this.items = Array.isArray(items) ? items : [];
    this.meta = meta;
    this.currentIndex = 0;
    this.answers = {};
    this.marked = new Set();
    this.durationSec = Math.max(1, Number(durationMinutes) || 10) * 60;
    this.remainingSec = this.durationSec;
    this.startedAt = Date.now();
    this.confirmingSubmit = false;
    this.submitted = false;

    this.timerId = setInterval(() => {
      if (this.submitted) return;
      this.remainingSec -= 1;
      const timerEl = this.mountEl.querySelector("#mock-timer-value");
      if (timerEl) {
        timerEl.textContent = formatTime(this.remainingSec);
        timerEl.parentElement?.classList.toggle("is-urgent", this.remainingSec <= 60);
      }
      if (this.remainingSec <= 0) {
        this.finalize(true);
      }
    }, 1000);

    this.render();
  }

  destroy() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  finalize(autoSubmitted = false) {
    if (this.submitted) return;
    this.submitted = true;
    this.destroy();

    const timeTakenSec = Math.min(
      this.durationSec,
      Math.max(1, Math.round((Date.now() - this.startedAt) / 1000))
    );

    const total = this.items.length;
    let correct = 0;
    let unattempted = 0;
    const wrongEntries = [];

    this.items.forEach((item, idx) => {
      const hasAns = Object.prototype.hasOwnProperty.call(this.answers, idx);
      if (!hasAns) {
        unattempted += 1;
        wrongEntries.push({
          ...item,
          selectedIndex: -1,
          selectedAnswer: "Unattempted",
          correctAnswer: (item.options || [])[item.correctIndex] || ""
        });
      } else if (this.answers[idx] === item.correctIndex) {
        correct += 1;
      } else {
        const sel = this.answers[idx];
        wrongEntries.push({
          ...item,
          selectedIndex: sel,
          selectedAnswer: (item.options || [])[sel] || "",
          correctAnswer: (item.options || [])[item.correctIndex] || ""
        });
      }
    });

    const incorrect = total - correct - unattempted;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

    if (typeof this.onSubmit === "function") {
      this.onSubmit({
        total,
        correct,
        incorrect,
        unattempted,
        score: correct,
        accuracy,
        timeTakenSec,
        autoSubmitted,
        items: this.items,
        answers: this.answers,
        wrongEntries,
        meta: this.meta
      });
    }
  }

  render() {
    if (!this.items.length) {
      this.mountEl.innerHTML = `<div class="empty-state"><p>No questions loaded for this mock exam.</p></div>`;
      return;
    }

    const q = this.items[this.currentIndex];
    const answeredCount = Object.keys(this.answers).length;
    const markedCount = this.marked.size;
    const unansweredCount = this.items.length - answeredCount;
    const isMarked = this.marked.has(this.currentIndex);
    const selected = this.answers[this.currentIndex];

    const paletteHtml = this.items
      .map((_, i) => {
        const cls = ["mock-pal-btn"];
        if (i === this.currentIndex) cls.push("is-current");
        if (this.marked.has(i)) cls.push("is-marked");
        else if (Object.prototype.hasOwnProperty.call(this.answers, i)) cls.push("is-answered");
        return `<button type="button" class="${cls.join(" ")}" data-jump="${i}" aria-label="Question ${i + 1}">${i + 1}</button>`;
      })
      .join("");

    const optionsHtml = (q.options || [])
      .slice(0, 4)
      .map((opt, idx) => {
        const active = selected === idx ? "is-selected" : "";
        return `
          <button type="button" class="option-btn mock-opt ${active}" data-mock-opt="${idx}">
            <span class="option-letter">${LETTERS[idx]}</span>
            <span>${esc(opt)}</span>
          </button>
        `;
      })
      .join("");

    const confirmHtml = this.confirmingSubmit
      ? `
        <div class="mock-confirm-box">
          <div>
            <strong>Submit Mock Examination?</strong>
            <p>Answered: ${answeredCount} &bull; Unanswered: ${unansweredCount} &bull; Marked for Review: ${markedCount}</p>
          </div>
          <div class="mock-confirm-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="mock-cancel-submit">Keep Reviewing</button>
            <button type="button" class="btn btn-primary btn-sm" id="mock-confirm-submit">Confirm Submit</button>
          </div>
        </div>
      `
      : "";

    this.mountEl.innerHTML = `
      <div class="mock-topbar">
        <div>
          <span class="badge badge-primary">Mock Examination</span>
          <h3 class="mock-title">${esc(this.meta.title || "Practice Mock Exam")}</h3>
        </div>
        <div class="mock-topbar-right">
          <div class="mock-timer ${this.remainingSec <= 60 ? "is-urgent" : ""}" aria-live="polite">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            <span id="mock-timer-value">${formatTime(this.remainingSec)}</span>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="mock-submit-btn">Submit Exam</button>
        </div>
      </div>

      ${confirmHtml}

      <div class="mock-layout">
        <div class="card mock-question-card">
          <div class="progress-header">
            <span>Question ${this.currentIndex + 1} of ${this.items.length}</span>
            <span>${answeredCount} / ${this.items.length} answered</span>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${Math.round(((this.currentIndex + 1) / this.items.length) * 100)}%"></div></div>

          <h4 class="question-text">${esc(q.question)}</h4>

          <div class="options-list">${optionsHtml}</div>

          <div class="mock-controls">
            <div class="mock-controls-left">
              <button type="button" class="btn btn-secondary btn-sm" id="mock-prev-btn" ${this.currentIndex === 0 ? "disabled" : ""}>&larr; Previous</button>
              <button type="button" class="btn btn-secondary btn-sm" id="mock-clear-btn" ${selected === undefined ? "disabled" : ""}>Clear Choice</button>
              <button type="button" class="btn ${isMarked ? "btn-ask-again" : "btn-ghost"} btn-sm" id="mock-mark-btn">
                ${isMarked ? "Unmark Review" : "Mark for Review"}
              </button>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="mock-next-btn">
              ${this.currentIndex === this.items.length - 1 ? "Review &amp; Submit" : "Save &amp; Next &rarr;"}
            </button>
          </div>
        </div>

        <aside class="card mock-palette-card" aria-label="Question Palette">
          <h4 class="palette-title">Question Palette</h4>
          <div class="mock-palette-grid">${paletteHtml}</div>
          <div class="palette-legend">
            <span><i class="leg-dot is-answered"></i> Answered (${answeredCount})</span>
            <span><i class="leg-dot is-marked"></i> Review (${markedCount})</span>
            <span><i class="leg-dot"></i> Unanswered (${unansweredCount})</span>
          </div>
          <button type="button" class="btn btn-ghost btn-sm btn-full" id="mock-exit-btn" style="margin-top:12px;">Cancel Exam</button>
        </aside>
      </div>
    `;

    this.mountEl.querySelectorAll("[data-mock-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.answers[this.currentIndex] = Number(btn.getAttribute("data-mock-opt"));
        this.render();
      });
    });

    this.mountEl.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.currentIndex = Number(btn.getAttribute("data-jump"));
        this.render();
      });
    });

    this.mountEl.querySelector("#mock-prev-btn")?.addEventListener("click", () => {
      if (this.currentIndex > 0) {
        this.currentIndex -= 1;
        this.render();
      }
    });

    this.mountEl.querySelector("#mock-next-btn")?.addEventListener("click", () => {
      if (this.currentIndex < this.items.length - 1) {
        this.currentIndex += 1;
        this.render();
      } else {
        this.confirmingSubmit = true;
        this.render();
      }
    });

    this.mountEl.querySelector("#mock-clear-btn")?.addEventListener("click", () => {
      delete this.answers[this.currentIndex];
      this.render();
    });

    this.mountEl.querySelector("#mock-mark-btn")?.addEventListener("click", () => {
      if (this.marked.has(this.currentIndex)) this.marked.delete(this.currentIndex);
      else this.marked.add(this.currentIndex);
      this.render();
    });

    this.mountEl.querySelector("#mock-submit-btn")?.addEventListener("click", () => {
      this.confirmingSubmit = true;
      this.render();
    });

    this.mountEl.querySelector("#mock-cancel-submit")?.addEventListener("click", () => {
      this.confirmingSubmit = false;
      this.render();
    });

    this.mountEl.querySelector("#mock-confirm-submit")?.addEventListener("click", () => {
      this.finalize(false);
    });

    this.mountEl.querySelector("#mock-exit-btn")?.addEventListener("click", () => {
      this.destroy();
      if (typeof this.onExit === "function") this.onExit();
    });
  }
}
