// Fixed legal facts from the country file (deadlines, forum rules), checked word for word against
// the law corpus. A fact whose quote is not found is still returned but marked verified: false, so the
// UI can label it instead of presenting it as law (e.g. after a law change or with the seed corpus).
import { loadCorpus } from "./rag/index.js";

const norm = (s) => s.replace(/\s+/g, " ").trim().toLowerCase();

export function verifyFact(code, fact) {
  if (!fact?.quote) return { ...fact, verified: false };
  const corpus = loadCorpus(code);
  const q = norm(fact.quote);
  const hit = corpus.chunks.find((c) => (!fact.law || c.law === fact.law) && norm(c.text).includes(q));
  return hit
    ? { ...fact, verified: true, ref: hit.ref, url: hit.url, corpus: hit.kind || corpus.kind }
    : { ...fact, verified: false };
}

const cache = new Map();

// Deadlines and procedures of a country with their verification status. Cached: the corpus is loaded once.
export function legalFacts(j) {
  if (cache.has(j.code)) return cache.get(j.code);
  const deadlines = Object.fromEntries(Object.entries(j.deadlines).map(([k, f]) => [k, verifyFact(j.code, f)]));
  const procedures = Object.fromEntries(Object.entries(j.procedures || {}).map(([k, p]) => [k, {
    ...p,
    facts: p.facts.map((f) => verifyFact(j.code, f)),
    warn: p.warn && verifyFact(j.code, p.warn),
  }]));
  const out = { deadlines, procedures };
  cache.set(j.code, out);
  return out;
}
