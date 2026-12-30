/**
 * Interactive 3D Flip Flashcard Engine
 * - Click/tap or Spacebar to flip smoothly
 * - Previous / Next navigation
 * - Active Recall queue: "Got It" (mastered) vs "Ask Again" (re-queued)
 * - Loop guard: caps repeated "Ask Again" cycles so users can never get stuck
 *   in an infinite loop when marking all remaining cards "Ask Again".
 */

const MAX_REQUEUE_PER_CARD = 2;

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export class FlashcardPlayer {
  constructor(mountEl, { onBackToEditor, onStartQuiz }) {
    this.mountEl = mountEl;
    this.onBackToEditor = onBackToEditor;
    this.onStartQuiz = onStartQuiz;
    this.allCards = [];
    this.queue = [];
    this.masteredIds = new Set();
    this.requeueCounts = {};
    this.currentPos = 0;
    this.isFlipped = false;
    this.loopNotice = "";
    this.isActive = false;

    this._onKeyDown = (event) => {
      if (!this.isActive) return;
      const tag = event.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "button") return;
      if (event.code === "Space") {
        event.preventDefault();
        this.flip();
      }
    };
  }

  start(items) {
    this.allCards = (items || []).map((item, idx) => ({
      id: item.id ?? idx + 1,
      front: item.flashcardFront || item.question || "Term",
      back:
        item.flashcardBack ||
        item.explanation ||
        (item.options && item.options[item.correctIndex]) ||
        ""
    }));
    this.queue = [...this.allCards];
    this.masteredIds = new Set();
    this.requeueCounts = {};
    this.currentPos = 0;
    this.isFlipped = false;
    this.loopNotice = "";
    this.isActive = true;

    window.removeEventListener("keydown", this._onKeyDown);
    window.addEventListener("keydown", this._onKeyDown);
    this.render();
  }

  destroy() {
    this.isActive = false;
    window.removeEventListener("keydown", this._onKeyDown);
  }

  flip() {
    if (!this.queue.length) return;
    this.isFlipped = !this.isFlipped;
    const cardEl = this.mountEl.querySelector("#fc-card");
    if (cardEl) {
      cardEl.classList.toggle("is-flipped", this.isFlipped);
    }
  }

  gotIt() {
    if (!this.queue.length) return;
    const current = this.queue[this.currentPos];
    this.masteredIds.add(current.id);
    this.queue.splice(this.currentPos, 1);
    this.loopNotice = "";
    if (this.currentPos >= this.queue.length) {
      this.currentPos = 0;
    }
    this.isFlipped = false;
    this.render();
  }

  askAgain() {
    if (!this.queue.length) return;
    const current = this.queue[this.currentPos];
    const count = (this.requeueCounts[current.id] || 0) + 1;
    this.requeueCounts[current.id] = count;

    // Anti-infinite-loop guard: if a card has been re-queued too many times,
    // move it out of the active loop with a friendly study suggestion.
    if (count > MAX_REQUEUE_PER_CARD) {
      this.queue.splice(this.currentPos, 1);
      this.masteredIds.add(current.id);
      this.loopNotice = "Card marked reviewed after multiple repeats to avoid an infinite loop. You can restart the deck anytime.";
    } else {
      const [card] = this.queue.splice(this.currentPos, 1);
      this.queue.push(card);
      this.loopNotice = this.queue.length === 1
        ? `Only 1 card left — review attempt ${count} of ${MAX_REQUEUE_PER_CARD + 1}.`
        : "Moved to the back of your deck for another round.";
    }

    if (this.currentPos >= this.queue.length) {
      this.currentPos = 0;
    }
    this.isFlipped = false;
    this.render();
  }

  prev() {
    if (this.queue.length <= 1) return;
    this.currentPos = (this.currentPos - 1 + this.queue.length) % this.queue.length;
    this.isFlipped = false;
    this.render();
  }

  next() {
    if (this.queue.length <= 1) return;
    this.currentPos = (this.currentPos + 1) % this.queue.length;
    this.isFlipped = false;
    this.render();
  }

  render() {
    const total = this.allCards.length;
    const mastered = this.masteredIds.size;
    const remaining = this.queue.length;

    if (!total) {
      this.mountEl.innerHTML = `<p style="text-align:center;color:var(--color-text-secondary);">No flashcards available.</p>`;
      return;
    }

    if (remaining === 0) {
      this.isActive = false;
      this.mountEl.innerHTML = `
        <div class="fc-complete-box">
          <span class="badge badge-success">Deck Mastered</span>
          <h3>Awesome work! You reviewed all ${total} cards.</h3>
          <p>Every flashcard in this deck has been completed. Restart to reinforce recall or test yourself with MCQs.</p>
          <div class="results-actions">
            <button type="button" class="btn btn-primary" id="fc-restart-btn">Restart Flashcard Deck</button>
            <button type="button" class="btn btn-secondary" id="fc-back-quiz-btn">Practice as Quiz</button>
            <button type="button" class="btn btn-ghost" id="fc-edit-notes-btn">Edit Notes</button>
          </div>
        </div>
      `;

      this.mountEl.querySelector("#fc-restart-btn")?.addEventListener("click", () => {
        this.start(this.allCards.map((c) => ({
          id: c.id,
          flashcardFront: c.front,
          flashcardBack: c.back
        })));
      });
      this.mountEl.querySelector("#fc-back-quiz-btn")?.addEventListener("click", () => {
        if (typeof this.onStartQuiz === "function") this.onStartQuiz();
      });
      this.mountEl.querySelector("#fc-edit-notes-btn")?.addEventListener("click", () => {
        if (typeof this.onBackToEditor === "function") this.onBackToEditor();
      });
      return;
    }

    const card = this.queue[this.currentPos];
    const progressPct = Math.round((mastered / total) * 100);

    this.mountEl.innerHTML = `
      <div class="fc-stats-bar">
        <div class="fc-stat-chip">
          <span>Card</span>
          <strong>${this.currentPos + 1} / ${remaining}</strong>
        </div>
        <div class="fc-stat-chip">
          <span>Remaining</span>
          <strong>${remaining}</strong>
        </div>
        <div class="fc-stat-chip mastered">
          <span>Mastered</span>
          <strong>${mastered}</strong>
        </div>
      </div>

      <div class="progress-track" aria-hidden="true">
        <div class="progress-fill" style="width:${progressPct}%;"></div>
      </div>

      ${this.loopNotice ? `<div class="fc-loop-notice">${escapeHtml(this.loopNotice)}</div>` : ""}

      <div class="flashcard-scene">
        <div
          class="flashcard ${this.isFlipped ? "is-flipped" : ""}"
          id="fc-card"
          role="button"
          tabindex="0"
          aria-label="Flashcard. Press Enter or Space to flip."
        >
          <div class="flashcard-face flashcard-front">
            <span class="flashcard-side-label">? Question &bull; Front</span>
            <span class="flashcard-side-badge-right">Que No : ${this.currentPos + 1}</span>
            <p class="flashcard-content">${escapeHtml(card.front)}</p>
            <span class="flashcard-hint">Tap card or press Spacebar to see Answer &rarr;</span>
          </div>
          <div class="flashcard-face flashcard-back">
            <span class="flashcard-side-label">&#10003; Answer &bull; Back</span>
            <span class="flashcard-side-badge-right">Flipped</span>
            <p class="flashcard-content">${escapeHtml(card.back)}</p>
            <span class="flashcard-hint">Tap to flip back &bull; Mark Got It or Ask Again below</span>
          </div>
        </div>
      </div>

      <div class="fc-recall-actions">
        <button type="button" class="btn btn-ask-again" id="fc-ask-again-btn">
          Ask Again
        </button>
        <button type="button" class="btn btn-got-it" id="fc-got-it-btn">
          Got It &#10003;
        </button>
      </div>

      <div class="player-nav">
        <button type="button" class="btn btn-secondary" id="fc-prev-btn" ${remaining <= 1 ? "disabled" : ""}>
          &larr; Previous
        </button>
        <button type="button" class="btn btn-ghost btn-sm" id="fc-flip-btn">Flip Card</button>
        <button type="button" class="btn btn-secondary" id="fc-next-btn" ${remaining <= 1 ? "disabled" : ""}>
          Next &rarr;
        </button>
      </div>
    `;

    const cardEl = this.mountEl.querySelector("#fc-card");
    cardEl?.addEventListener("click", () => this.flip());
    cardEl?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.code === "Space") {
        e.preventDefault();
        this.flip();
      }
    });

    this.mountEl.querySelector("#fc-flip-btn")?.addEventListener("click", () => this.flip());
    this.mountEl.querySelector("#fc-got-it-btn")?.addEventListener("click", () => this.gotIt());
    this.mountEl.querySelector("#fc-ask-again-btn")?.addEventListener("click", () => this.askAgain());
    this.mountEl.querySelector("#fc-prev-btn")?.addEventListener("click", () => this.prev());
    this.mountEl.querySelector("#fc-next-btn")?.addEventListener("click", () => this.next());
  }
}
