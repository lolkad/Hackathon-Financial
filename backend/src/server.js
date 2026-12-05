import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import Anthropic from "@anthropic-ai/sdk";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { analyzeContract, AnalysisError, demoMode } from "./analyze.js";
import { draftComplaint, reviewReply } from "./dispute.js";
import { analyzeDispute } from "./disputeAnalysis.js";
import { listJurisdictions, getJurisdiction } from "./jurisdictions/index.js";
import { extractFiles, MAX_FILES } from "./extract.js";
import { legalFacts } from "./legalFacts.js";
import { caseTimeline, NEXT_STEP_RULES } from "./timeline.js";
import { calculateLoan } from "./calc/loan.js";
import { loadCorpus } from "./rag/index.js";

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || true }));
app.use(express.json({ limit: "2mb" }));

// Files stay in memory only and are never written to disk.
// Field "file" (one file) and/or "files" (several, e.g. one photo per page, in page order).
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024, files: MAX_FILES } })
  .fields([{ name: "file", maxCount: 1 }, { name: "files", maxCount: MAX_FILES }]);
const uploadedFiles = (req) => [...(req.files?.file || []), ...(req.files?.files || [])];

// Wraps an async handler with the shared error responses.
const handle = (fn) => async (req, res) => {
  try {
    res.json(await fn(req));
  } catch (err) {
    sendError(res, err);
  }
};

// Dispute case: AI draft of a complaint letter, and AI review of the bank's reply.
app.post("/api/complaint", handle((req) => draftComplaint(req.body || {})));
app.post("/api/review-reply", handle((req) => reviewReply(req.body || {})));
// Dispute analysis: both parties' positions, strengths and the next step, built on the case's life path.
app.post("/api/dispute-analysis", handle((req) => analyzeDispute(req.body || {})));
// Dispute timeline: events, legal deadlines with sources and assumptions, and the rule-based next step. No AI, instant.
app.post("/api/case-timeline", handle(async (req) => {
  const c = req.body?.case || {};
  return { ...caseTimeline(c, getJurisdiction(req.body?.country || c.country)), rules: NEXT_STEP_RULES.map(({ when, path }) => ({ when, path })) };
}));

// Loan cost calculator: real THM, total cost and legal-cap checks. Plain maths, no AI, instant.
app.post("/api/loan-calc", handle(async (req) => calculateLoan(req.body || {}, req.body?.country)));

app.get("/api/health", (_req, res) => res.json({ ok: true, demoMode: demoMode() }));

// Supported countries, their laws, deadlines and help links, plus the state of each law corpus.
app.get("/api/jurisdictions", handle(async () =>
  listJurisdictions().map((j) => {
    const c = loadCorpus(j.code);
    // Deadlines and forum rules, each with verified: true/false against the law text.
    return { ...j, ...legalFacts(getJurisdiction(j.code)), corpus: { kind: c.kind, builtAt: c.builtAt, sections: c.chunks.length } };
  }),
));

// Text from PDFs, scans and photos (OCR), without analysing it. Lets the UI show the text for checking first.
app.post("/api/extract", upload, handle(async (req) =>
  extractFiles(uploadedFiles(req), getJurisdiction(req.body?.country)),
));

// Multipart upload (fields "file" / "files") or JSON body { "text": "..." }.
app.post("/api/analyze", upload, async (req, res) => {
  try {
    const files = uploadedFiles(req);
    const { text, extraction } = files.length
      ? await extractFiles(files, getJurisdiction(req.body?.country))
      : { text: req.body?.text, extraction: null };
    // Optional extra names to hide, comma-separated.
    const names = String(req.body?.names || "").split(",").map((n) => n.trim());
    const { analysis, privacy, meta } = await analyzeContract(text, { extraNames: names, country: req.body?.country });
    res.json({ text, extraction, analysis, privacy, meta });
  } catch (err) {
    sendError(res, err);
  }
});

// Errors thrown by middleware (e.g. multer's file-size limit) get the same JSON responses.
app.use((err, _req, res, _next) => sendError(res, err));

function sendError(res, err) {
  if (err instanceof multer.MulterError) {
    const tooBig = err.code === "LIMIT_FILE_SIZE";
    return res.status(413).json({ error: tooBig ? "A file is too big (max 15 MB each)." : `Upload problem: ${err.message}.` });
  }
  if (err instanceof AnalysisError || ([400, 422].includes(err.status) && !(err instanceof Anthropic.APIError))) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err instanceof AnalysisError) return res.status(err.status).json({ error: err.message });
  if (err instanceof Anthropic.RateLimitError) return res.status(429).json({ error: "Too many requests, please try again in a minute." });
  if (err instanceof Anthropic.APIError) {
    console.error("Claude API error", err.status, err.message);
    return res.status(502).json({ error: "The AI service is not available right now." });
  }
  console.error(err);
  res.status(500).json({ error: "Unexpected error." });
}

// Serve the built React app (../frontend/dist) from the same port, if it exists.
const dist = fileURLToPath(new URL(process.env.FRONTEND_DIST || "../../frontend/dist", import.meta.url));
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile("index.html", { root: dist }));
  console.log(`Serving frontend from ${dist}`);
}

const port = Number(process.env.PORT || 3001);
app.listen(port, () => console.log(`Backend on :${port} (demo mode: ${demoMode()})`));
