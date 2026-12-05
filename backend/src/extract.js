// Turns uploaded files (PDF, phone photo, scan, plain text) into contract text.
// Everything runs on this server: MuPDF reads and renders PDFs/images, Tesseract (WASM) does the OCR.
// No file or raw text is sent to any AI here; pseudonymize() runs afterwards on the extracted text.
import * as mupdf from "mupdf";
import { createWorker } from "tesseract.js";
import { createRequire } from "node:module";
import { AnalysisError } from "./analyze.js";

const require = createRequire(import.meta.url);

export const MAX_FILES = 10;
const MAX_OCR_PAGES = 15; // ~4-5 s per page on the VPS
const MIN_PAGE_CHARS = 40; // a PDF page with less embedded text than this is treated as a scan
const TARGET_PX = 2800; // long side for OCR: small phone shots get upscaled, huge ones shrunk
const LOW_CONFIDENCE = 60; // below this, try the page rotated (sideways or upside-down photos)

const IMAGE_TYPES = {
  "image/jpeg": "image/jpeg", "image/jpg": "image/jpeg", "image/png": "image/png",
  "image/webp": "image/webp", "image/tiff": "image/tiff", "image/bmp": "image/bmp", "image/gif": "image/gif",
};
const IMAGE_EXT = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", tif: "image/tiff", tiff: "image/tiff", bmp: "image/bmp", gif: "image/gif" };

function kindOf(file) {
  const ext = file.originalname.toLowerCase().split(".").pop();
  if (file.mimetype === "application/pdf" || ext === "pdf") return { kind: "pdf", mime: "application/pdf" };
  if (IMAGE_TYPES[file.mimetype] || IMAGE_EXT[ext]) return { kind: "image", mime: IMAGE_TYPES[file.mimetype] || IMAGE_EXT[ext] };
  if (file.mimetype.startsWith("text/") || ext === "txt" || ext === "md") return { kind: "text" };
  if (/hei[cf]/.test(file.mimetype) || /^hei[cf]$/.test(ext)) {
    throw new AnalysisError("HEIC photos are not supported yet. Please send the photo as JPG (on iPhone: Settings > Camera > Formats > Most Compatible).", 415);
  }
  throw new AnalysisError("Please upload a PDF, a photo (JPG, PNG, WebP) or a text file.", 415);
}

// One OCR worker per language, created on first use and kept warm. Jobs on a worker run one at a time.
const workers = new Map();
function ocrWorker(ocr) {
  if (!workers.has(ocr.lang)) {
    const { langPath, gzip } = require(ocr.data);
    workers.set(ocr.lang, createWorker(ocr.lang, 1, { langPath, gzip, cacheMethod: "none" }).catch((err) => {
      workers.delete(ocr.lang);
      throw err;
    }));
  }
  return workers.get(ocr.lang);
}

function renderPage(page, degrees) {
  const [x0, y0, x1, y1] = page.getBounds();
  const scale = Math.min(4, TARGET_PX / Math.max(x1 - x0, y1 - y0));
  const m = mupdf.Matrix.concat(mupdf.Matrix.scale(scale, scale), mupdf.Matrix.rotate(degrees));
  return page.toPixmap(m, mupdf.ColorSpace.DeviceGray, false, true).asPNG();
}

async function ocrPage(page, ocr) {
  const worker = await ocrWorker(ocr);
  let best = null;
  for (const degrees of [0, 90, 270, 180]) {
    const { data } = await worker.recognize(renderPage(page, degrees));
    if (!best || data.confidence > best.confidence) best = { text: data.text, confidence: data.confidence, degrees };
    if (best.confidence >= LOW_CONFIDENCE) break;
  }
  return best;
}

// Typical Tesseract slips in Hungarian contracts that would change the meaning of numbers or layout.
export function cleanOcrText(text) {
  return text
    // (thousands groups have 3 digits) followed by a space and "9x" is a percentage in a contract.
    // (thousands groups are 3 digits) followed by "9x" is a percentage in a contract.
    .replace(/(?<!\d)(\d{1,3}(?:,\d{1,2})?)(?: 9\d| ?9%| 9\.| ?%)(?![\d%])/g, "$1 %")
    // list bullets read as "e", "»", "*" or a quote mark
    .replace(/^[e»*"'•·]{1,2} (?=\p{Lu})/gmu, "- ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function extractDocument(file, mime, ocr, budget) {
  const doc = mupdf.Document.openDocument(file.buffer, mime);
  try {
    return await readPages(doc, mime, ocr, budget);
  } finally {
    doc.destroy(); // free WASM memory now rather than at garbage collection
  }
}

async function readPages(doc, mime, ocr, budget) {
  const parts = [];
  const pages = doc.countPages();
  let ocrPages = 0;
  const confidences = [];
  for (let i = 0; i < pages; i++) {
    const page = doc.loadPage(i);
    const embedded = mime === "application/pdf" ? page.toStructuredText().asText().trim() : "";
    if (embedded.replace(/\s/g, "").length >= MIN_PAGE_CHARS) {
      parts.push(embedded);
      continue;
    }
    if (budget.pages <= 0) throw new AnalysisError(`Too many scanned pages: at most ${MAX_OCR_PAGES} pages can be read from pictures at once.`, 413);
    budget.pages--;
    const r = await ocrPage(page, ocr);
    ocrPages++;
    confidences.push(r.confidence);
    parts.push(cleanOcrText(r.text));
  }
  return { text: parts.join("\n\n"), pages, ocrPages, confidences };
}

/**
 * Extracts text from uploaded files, in upload order (e.g. several photos of one contract).
 * Returns { text, extraction } where extraction says how the text was read, so the UI can ask
 * the user to check OCR'd text (numbers especially) before analysing it.
 */
export async function extractFiles(files, j) {
  if (!files.length) throw new AnalysisError("No file received.", 400);
  if (files.length > MAX_FILES) throw new AnalysisError(`Please upload at most ${MAX_FILES} files at once.`, 413);
  const budget = { pages: MAX_OCR_PAGES };
  const texts = [];
  const details = [];
  for (const file of files) {
    const { kind, mime } = kindOf(file);
    if (kind === "text") {
      texts.push(file.buffer.toString("utf8"));
      details.push({ name: file.originalname, kind, pages: 1, ocrPages: 0 });
      continue;
    }
    let r;
    try {
      r = await extractDocument(file, mime, j.ocr, budget);
    } catch (err) {
      if (err instanceof AnalysisError) throw err;
      throw new AnalysisError(`Could not open "${file.originalname}". Is it a valid ${kind === "pdf" ? "PDF" : "image"}?`, 422);
    }
    texts.push(r.text);
    const confidence = r.confidences.length ? Math.round(Math.min(...r.confidences)) : null;
    details.push({ name: file.originalname, kind, pages: r.pages, ocrPages: r.ocrPages, confidence });
  }
  const text = texts.join("\n\n").trim();
  const ocrPages = details.reduce((n, d) => n + d.ocrPages, 0);
  const confidences = details.map((d) => d.confidence).filter((c) => c != null);
  const confidence = confidences.length ? Math.min(...confidences) : null;
  const method = ocrPages === 0 ? "text" : ocrPages === details.reduce((n, d) => n + d.pages, 0) ? "ocr" : "mixed";
  const warnings = [];
  if (ocrPages) warnings.push("Part of this text was read from a picture. Check the numbers (amounts, interest, THM) and names before relying on the analysis.");
  if (confidence != null && confidence < 70) warnings.push("The picture was hard to read. A sharper, straight, well-lit photo will give better results.");
  return { text, extraction: { method, files: details, ocrPages, confidence, warnings } };
}
