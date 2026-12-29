/**
 * Client-side A4 Revision PDF Exporter using lazy-loaded jsPDF.
 * - Includes NoteQuiz branding, quiz title, questions, 4 options,
 *   answer key, short explanations, automatic page breaks, and page numbers.
 */

const JSPDF_CDN = "https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js";
const OPTION_LETTERS = ["A", "B", "C", "D"];

let jspdfPromise = null;

function loadJsPdf() {
  if (window.jspdf?.jsPDF) {
    return Promise.resolve(window.jspdf.jsPDF);
  }
  if (!jspdfPromise) {
    jspdfPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = JSPDF_CDN;
      script.async = true;
      script.onload = () => {
        if (window.jspdf?.jsPDF) {
          resolve(window.jspdf.jsPDF);
        } else {
          reject(new Error("jsPDF failed to initialize."));
        }
      };
      script.onerror = () => reject(new Error("Failed to load PDF export library."));
      document.head.appendChild(script);
    });
  }
  return jspdfPromise;
}

function sanitizeFilename(title = "NoteQuiz-Revision") {
  return String(title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "notequiz-revision";
}

export async function exportRevisionPdf(quiz) {
  if (!quiz || !Array.isArray(quiz.items) || !quiz.items.length) {
    throw new Error("Generate a quiz first before downloading a revision PDF.");
  }

  const JsPDF = await loadJsPdf();
  const doc = new JsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const maxWidth = pageWidth - margin * 2;
  const bottomLimit = pageHeight - 18;
  let y = 18;

  const ensureSpace = (needed = 12) => {
    if (y + needed > bottomLimit) {
      doc.addPage();
      y = 18;
    }
  };

  // Top Brand Header Bar
  doc.setFillColor(99, 91, 255);
  doc.rect(0, 0, pageWidth, 28, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("NoteQuiz", margin, 12.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("Printable A4 Revision Sheet  •  Turn your notes into smarter practice", margin, 20);

  y = 38;

  // Quiz Title & Meta
  doc.setTextColor(23, 32, 51);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  const titleLines = doc.splitTextToSize(String(quiz.title || "NoteQuiz Practice Set"), maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 6.5 + 2;

  const modeLabel =
    quiz.mode === "assertion_reason"
      ? "Assertion-Reason"
      : quiz.mode === "flashcard"
        ? "Flashcards & Q&A"
        : "Multiple Choice Questions (MCQs)";

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Mode: ${modeLabel}   |   Total Questions: ${quiz.items.length}   |   Generated: ${new Date().toLocaleDateString("en-IN")}`,
    margin,
    y
  );
  y += 8;

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // Questions Section
  doc.setTextColor(23, 32, 51);
  quiz.items.forEach((item, index) => {
    const qPrefix = `Q${index + 1}. `;
    const qText = item.assertion && item.reason
      ? `${qPrefix}Assertion (A): ${item.assertion}\nReason (R): ${item.reason}`
      : `${qPrefix}${item.question || item.flashcardFront || ""}`;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    const qLines = doc.splitTextToSize(qText, maxWidth);
    ensureSpace(qLines.length * 5.2 + 24);

    doc.text(qLines, margin, y);
    y += qLines.length * 5.2 + 2.5;

    if (Array.isArray(item.options) && item.options.length > 0 && quiz.mode !== "flashcard") {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.8);
      item.options.slice(0, 4).forEach((opt, optIdx) => {
        const optLines = doc.splitTextToSize(`   ${OPTION_LETTERS[optIdx]}. ${opt}`, maxWidth - 4);
        ensureSpace(optLines.length * 4.7 + 1);
        doc.text(optLines, margin, y);
        y += optLines.length * 4.7 + 1;
      });
    } else if (quiz.mode === "flashcard") {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.8);
      doc.setTextColor(71, 85, 105);
      const ansLines = doc.splitTextToSize(`   Answer: ${item.flashcardBack || item.explanation || ""}`, maxWidth - 4);
      ensureSpace(ansLines.length * 4.7 + 2);
      doc.text(ansLines, margin, y);
      y += ansLines.length * 4.7 + 2;
      doc.setTextColor(23, 32, 51);
    }

    y += 5;
  });

  // Answer Key & Explanations Section
  ensureSpace(26);
  y += 4;
  doc.setDrawColor(99, 91, 255);
  doc.setLineWidth(0.6);
  doc.line(margin, y, pageWidth - margin, y);
  y += 9;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(99, 91, 255);
  doc.text("Answer Key & Explanations", margin, y);
  y += 8;

  quiz.items.forEach((item, index) => {
    const correctLetter = OPTION_LETTERS[item.correctIndex] || "A";
    const correctOption = Array.isArray(item.options) ? item.options[item.correctIndex] || "" : "";
    const answerHeader = quiz.mode === "flashcard"
      ? `${index + 1}. ${item.flashcardBack || correctOption}`
      : `${index + 1}. ${correctLetter}${correctOption ? ` — ${correctOption}` : ""}`;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.8);
    doc.setTextColor(22, 163, 74);
    const ansLines = doc.splitTextToSize(answerHeader, maxWidth);
    ensureSpace(ansLines.length * 4.6 + 10);
    doc.text(ansLines, margin, y);
    y += ansLines.length * 4.6 + 1;

    if (item.explanation && quiz.mode !== "flashcard") {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.2);
      doc.setTextColor(71, 85, 105);
      const expLines = doc.splitTextToSize(`   Note: ${item.explanation}`, maxWidth - 3);
      ensureSpace(expLines.length * 4.3 + 2);
      doc.text(expLines, margin, y);
      y += expLines.length * 4.3 + 2.5;
    } else {
      y += 2;
    }
  });

  // Page numbers footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(148, 163, 184);
    doc.text(`NoteQuiz • Printable Revision Sheet`, margin, pageHeight - 9);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 9, { align: "right" });
  }

  doc.save(`${sanitizeFilename(quiz.title)}.pdf`);
}
