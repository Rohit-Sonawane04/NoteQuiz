/**
 * Client-side PDF text extractor using lazy-loaded PDF.js (no file ever leaves the browser).
 * - Accepts PDF only, max 5 MB
 * - Free max 3 pages / Pro max 20 pages
 * - Detects scanned/image PDFs (< 30 words extracted)
 */

const PDFJS_VERSION = "4.10.38";
const PDFJS_CDN_ESM = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.min.mjs`;
const PDFJS_WORKER_CDN = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.worker.min.mjs`;

const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB
const SCANNED_PDF_MIN_WORDS = 30;
export const SCANNED_PDF_MESSAGE =
  "This PDF appears to be a scanned image or handwritten note. Please upload a typed PDF or paste your notes directly.";

let pdfjsLibPromise = null;

async function loadPdfJs() {
  if (!pdfjsLibPromise) {
    pdfjsLibPromise = import(PDFJS_CDN_ESM).then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
      return lib;
    });
  }
  return pdfjsLibPromise;
}

export function countWords(text = "") {
  const cleaned = String(text).trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

/**
 * Extract selectable text from a typed PDF file.
 * @param {File} file
 * @param {{ isPro: boolean }} options
 * @returns {Promise<{ text: string, wordCount: number, pageCount: number, extractedPages: number }>}
 */
export async function extractTextFromPdf(file, { isPro = false } = {}) {
  if (!file) {
    throw new Error("Please select a PDF file.");
  }

  const isPdfMime = file.type === "application/pdf";
  const isPdfExt = file.name.toLowerCase().endsWith(".pdf");
  if (!isPdfMime && !isPdfExt) {
    throw new Error("Only PDF (.pdf) files are supported.");
  }

  if (file.size === 0) {
    throw new Error("This PDF file is empty. Please upload a valid typed PDF.");
  }

  if (file.size > MAX_PDF_BYTES) {
    throw new Error("PDF file exceeds the 5 MB maximum size limit.");
  }

  const maxPages = isPro ? 20 : 3;
  const arrayBuffer = await file.arrayBuffer();
  const pdfjs = await loadPdfJs();

  let pdfDoc;
  try {
    pdfDoc = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  } catch {
    throw new Error("Could not read this PDF file. Please ensure it is not corrupted or password-protected.");
  }

  const pageCount = pdfDoc.numPages || 0;
  if (pageCount === 0) {
    throw new Error("This PDF contains no readable pages.");
  }

  if (pageCount > maxPages) {
    const planLabel = isPro ? "Pro (20 pages)" : "Free (3 pages)";
    const err = new Error(
      `This PDF has ${pageCount} pages, which exceeds your ${planLabel} limit.${!isPro ? " Upgrade to Exam Pass to upload up to 20 pages." : ""}`
    );
    err.code = "PAGE_LIMIT_EXCEEDED";
    throw err;
  }

  const pageTexts = [];
  for (let i = 1; i <= pageCount; i += 1) {
    const page = await pdfDoc.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .filter(Boolean);
    pageTexts.push(strings.join(" "));
  }

  const combinedText = pageTexts
    .join("\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const wordCount = countWords(combinedText);
  if (wordCount < SCANNED_PDF_MIN_WORDS) {
    const err = new Error(SCANNED_PDF_MESSAGE);
    err.code = "SCANNED_PDF";
    throw err;
  }

  return {
    text: combinedText,
    wordCount,
    pageCount,
    extractedPages: pageCount
  };
}
