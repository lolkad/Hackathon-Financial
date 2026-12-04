import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import pdfParse from "pdf-parse/lib/pdf-parse.js";
import Anthropic from "@anthropic-ai/sdk";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { analyzeContract, AnalysisError, demoMode } from "./analyze.js";
import { draftComplaint, reviewReply } from "./dispute.js";
import { analyzeDispute } from "./disputeAnalysis.js";
import { listJurisdictions } from "./jurisdictions/index.js";
import { calculateLoan } from "./calc/loan.js";
import { loadCorpus } from "./rag/index.js";

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || true }));
app.use(express.json({ limit: "2mb" }));

// Files stay in memory only and are never written to disk.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

async function extractText(file) {
  const name = file.originalname.toLowerCase();
  if (file.mimetype === "application/pdf" || name.endsWith(".pdf")) {
    return (await pdfParse(file.buffer)).text;
  }
  if (file.mimetype.startsWith("text/") || /\.(txt|md)$/.test(name)) {
    return file.buffer.toString("utf8");
  }
  throw new AnalysisError("Only PDF or text files can be uploaded.", 415);
}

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

// Loan cost calculator: real THM, total cost and legal-cap checks. Plain maths, no AI, instant.
app.post("/api/loan-calc", handle(async (req) => calculateLoan(req.body || {}, req.body?.country)));

app.get("/api/health", (_req, res) => res.json({ ok: true, demoMode: demoMode() }));

// Supported countries, their laws, deadlines and help links, plus the state of each law corpus.
app.get("/api/jurisdictions", handle(async () =>
  listJurisdictions().map((j) => {
    const c = loadCorpus(j.code);
    return { ...j, corpus: { kind: c.kind, builtAt: c.builtAt, sections: c.chunks.length } };
  }),
));

// Multipart upload (field "file") or JSON body { "text": "..." }.
app.post("/api/analyze", upload.single("file"), async (req, res) => {
  try {
    const text = req.file ? await extractText(req.file) : req.body?.text;
    // Optional extra names to hide, comma-separated.
    const names = String(req.body?.names || "").split(",").map((n) => n.trim());
    const { analysis, privacy, meta } = await analyzeContract(text, { extraNames: names, country: req.body?.country });
    res.json({ text, analysis, privacy, meta });
  } catch (err) {
    sendError(res, err);
  }
});

function sendError(res, err) {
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
