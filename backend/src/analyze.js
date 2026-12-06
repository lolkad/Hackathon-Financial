import Anthropic from "@anthropic-ai/sdk";
import { readFileSync } from "node:fs";
import { analysisSchema } from "./schema.js";
import { systemPrompt, userPrompt } from "./prompt.js";
import { pseudonymize } from "./pseudonymize.js";
import { getJurisdiction } from "./jurisdictions/index.js";
import { verifyContractQuotes } from "./quoteCheck.js";
import { retrieve, sourcesBlock, verifyCitations, loadCorpus, coreSectionIds } from "./rag/index.js";

const SAMPLE = JSON.parse(readFileSync(new URL("./sample-response.json", import.meta.url), "utf8"));
const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
const MAX_CHARS = 200_000;

// Demo mode: no API key, or DEMO_MODE=1 -> return the saved sample answer.
export const demoMode = () => process.env.DEMO_MODE === "1" || !process.env.ANTHROPIC_API_KEY;

export class AnalysisError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

// Queries for retrieval: each contract paragraph, plus the country's topic terms.
export function contractQueries(text, j) {
  const paragraphs = text.split(/\n\s*\n|\n(?=\d+\.\d*\.?\s)/).map((p) => p.trim()).filter((p) => p.length > 40);
  return [...paragraphs, ...Object.values(j.topicQueries)];
}

// Core sections for the topics the contract touches, then the best search matches.
export const retrieveForContract = (text, j) =>
  retrieve(j.code, contractQueries(text, j), { pin: coreSectionIds(j, { text }), maxPinned: 12, limit: 20 });

// Replaces the AI's raw citations with verified ones (or none) on every risk.
export function attachLegalBasis(analysis, sources, corpusKind) {
  let rejected = 0;
  const risks = analysis.risks.map((r) => {
    const v = verifyCitations(r.legal_basis, sources, corpusKind);
    rejected += v.rejected;
    return { ...r, legal_basis: v.verified };
  });
  return { ...analysis, risks, _citations: { rejected } };
}

export async function analyzeContract(text, { extraNames = [], country } = {}) {
  if (!text || text.trim().length < 50) {
    throw new AnalysisError("Could not read enough text from the document. If it is a photo, try a sharper, well-lit picture.", 422);
  }
  if (text.length > MAX_CHARS) throw new AnalysisError("The document is too long for this prototype.", 413);
  const j = getJurisdiction(country);
  const corpus = loadCorpus(j.code);

  // Personal data -> aliases. Only the aliased text leaves this server.
  const pseudo = pseudonymize(text, j.pii, extraNames);
  const sources = retrieveForContract(pseudo.text, j);
  const privacy = { replaced: pseudo.summary, aliases: pseudo.aliases, aiSawText: pseudo.text };
  const meta = {
    country: j.code,
    corpus: { kind: corpus.kind, builtAt: corpus.builtAt, source: corpus.source },
    sourcesUsed: sources.map(({ sourceId, ref, url }) => ({ sourceId, ref, url })),
  };

  if (demoMode()) {
    // The sample answer cites by section number; map those to the retrieved passages and verify them too.
    const sample = structuredClone(SAMPLE);
    const all = corpus.chunks.map((c, i) => ({ sourceId: `D${i}`, ...c }));
    for (const r of sample.risks) {
      r.legal_basis = (r.legal_basis || []).map((b) => ({ source_id: all.find((c) => c.ref === b.ref)?.sourceId, quote: b.quote }));
    }
    return { analysis: { ...verifyContractQuotes(attachLegalBasis(sample, all, corpus.kind), text), _source: "demo" }, privacy, meta };
  }

  const client = new Anthropic();
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    system: [{ type: "text", text: systemPrompt(j), cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: userPrompt(pseudo.text, sourcesBlock(sources)) }],
    output_config: { effort: "medium", format: { type: "json_schema", schema: analysisSchema } },
    // If Claude declines on a safety classifier, the API retries on a fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });

  if (response.stop_reason === "refusal") throw new AnalysisError("The AI declined to analyse this document.", 502);
  if (response.stop_reason === "max_tokens") throw new AnalysisError("The analysis got too long, please try again.", 502);
  const block = response.content.find((b) => b.type === "text");
  if (!block) throw new AnalysisError("Empty AI response.", 502);
  // Contract quotes are checked against the original text (after restoring aliases), like the law quotes.
  const result = verifyContractQuotes(attachLegalBasis(pseudo.restore(JSON.parse(block.text)), sources, corpus.kind), text);
  return { analysis: { ...result, _source: "ai", _model: MODEL }, privacy, meta };
}
