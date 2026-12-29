/**
 * Interactive MCQ & Assertion-Reason Quiz Engine
 * - Displays one question at a time with progress bar
 * - Locks question on selection, highlights green/red, shows explanation
 * - Supports Previous/Next navigation while preserving answer states
 * - Calculates Score & Accuracy and reports wrong items for "Retry Wrong Answers Only"
 */

const OPTION_LETTERS = ["A", "B", "C", "D"];

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function parseAssertionReason(item) {
  if (item.assertion && item.reason) {
    return { assertion: item.assertion, reason: item.reason };
  }
  const text = String(item.question || "");
  const match = text.match(/Assertion\s*\(A\)\s*:\s*([\s\S]*?)\s*Reason\s*\(R\)\s*:\s*([\s\S]*)/i);
  if (match) {
    return { assertion: match[1].trim(), reason: match[2].trim() };
  }
  return null;
}

export class QuizPlayer {
  constructor(mountEl, { onComplete }) {
    this.mountEl = mountEl;
    this.onComplete = onComplete;
    this.items = [];
    this.mode = "mcq";
    this.currentIndex = 0;
    this.answers = {}; // { [itemIndex]: selectedOptionIndex }
  }

  start(items, mode = "mcq") {
    this.items = Array.isArray(items) ? items : [];
    this.mode = mode;
    this.currentIndex = 0;
    this.answers = {};
    this.render();
  }

  getSummary() {
    const total = this.items.length;
    let correct = 0;
    const wrongItems = [];

    this.items.forEach((item, idx) => {
      const selected = this.answers[idx];
      if (selected === item.correctIndex) {
        correct += 1;
      } else {
        wrongItems.push(item);
      }
    });

    const incorrect = total - correct;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

    return { total, correct, incorrect, score: correct, accuracy, wrongItems };
  }

  handleSelect(optionIndex) {
    // Prevent multiple submissions for the same question
    if (Object.prototype.hasOwnProperty.call(this.answers, this.currentIndex)) {
      return;
    }
    this.answers[this.currentIndex] = optionIndex;
    this.render();
  }

  goPrev() {
    if (this.currentIndex > 0) {
      this.currentIndex -= 1;
      this.render();
    }
  }

  goNext() {
    if (this.currentIndex < this.items.length - 1) {
      this.currentIndex += 1;
      this.render();
      return;
    }
    if (typeof this.onComplete === "function") {
      this.onComplete(this.getSummary());
    }
  }

  render() {
    if (!this.items.length) {
      this.mountEl.innerHTML = `<p style="text-align:center;color:var(--color-text-secondary);">No questions available.</p>`;
      return;
    }

    const item = this.items[this.currentIndex];
    const total = this.items.length;
    const number = this.currentIndex + 1;
    const progressPct = Math.round((number / total) * 100);
    const hasAnswered = Object.prototype.hasOwnProperty.call(this.answers, this.currentIndex);
    const selectedIdx = this.answers[this.currentIndex];
    const isCorrect = hasAnswered && selectedIdx === item.correctIndex;
    const isLast = this.currentIndex === total - 1;
    const answeredCount = Object.keys(this.answers).length;

    const arParts = this.mode === "assertion_reason" ? parseAssertionReason(item) : null;

    const questionBlock = arParts
      ? `
        <div class="ar-statement-box">
          <div class="ar-statement-label">Assertion (A)</div>
          <p class="ar-statement-text">${escapeHtml(arParts.assertion)}</p>
        </div>
        <div class="ar-statement-box" style="margin-bottom:20px;">
          <div class="ar-statement-label">Reason (R)</div>
          <p class="ar-statement-text">${escapeHtml(arParts.reason)}</p>
        </div>
      `
      : `<h3 class="question-text">${escapeHtml(item.question)}</h3>`;

    const optionsHtml = (item.options || [])
      .slice(0, 4)
      .map((opt, idx) => {
        let cls = "option-btn";
        if (hasAnswered) {
          if (idx === item.correctIndex) {
            cls += " is-correct";
          } else if (idx === selectedIdx && idx !== item.correctIndex) {
            cls += " is-incorrect";
          }
        }
        return `
          <button
            type="button"
            class="${cls}"
            data-option-index="${idx}"
            ${hasAnswered ? "disabled" : ""}
            aria-label="Option ${OPTION_LETTERS[idx]}: ${escapeHtml(opt)}"
          >
            <span class="option-letter">${OPTION_LETTERS[idx]}</span>
            <span>${escapeHtml(opt)}</span>
          </button>
        `;
      })
      .join("");

    const explanationHtml = hasAnswered
      ? `
        <div class="explanation-box ${isCorrect ? "is-correct" : "is-incorrect"}" role="status">
          <div class="explanation-title">
            ${isCorrect ? "Correct Answer!" : `Incorrect — Correct Answer: ${OPTION_LETTERS[item.correctIndex]}. ${escapeHtml((item.options || [])[item.correctIndex] || "")}`}
          </div>
          <p class="explanation-text">${escapeHtml(item.explanation || "")}</p>
        </div>
      `
      : "";

    this.mountEl.innerHTML = `
      <div class="progress-header">
        <span>Question ${number} of ${total}</span>
        <span>${answeredCount} / ${total} answered</span>
      </div>
      <div class="progress-track" aria-hidden="true">
        <div class="progress-fill" style="width:${progressPct}%;"></div>
      </div>

      ${questionBlock}

      <div class="options-list" role="group" aria-label="Answer options">
        ${optionsHtml}
      </div>

      ${explanationHtml}

      <div class="player-nav">
        <button type="button" class="btn btn-secondary" id="qp-prev-btn" ${this.currentIndex === 0 ? "disabled" : ""}>
          &larr; Previous
        </button>
        <button type="button" class="btn btn-primary" id="qp-next-btn" ${!hasAnswered ? "disabled" : ""}>
          ${isLast ? "Finish &amp; View Results" : "Next Question &rarr;"}
        </button>
      </div>
    `;

    this.mountEl.querySelectorAll("[data-option-index]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-option-index"));
        this.handleSelect(idx);
      });
    });

    this.mountEl.querySelector("#qp-prev-btn")?.addEventListener("click", () => this.goPrev());
    this.mountEl.querySelector("#qp-next-btn")?.addEventListener("click", () => this.goNext());
  }
}
