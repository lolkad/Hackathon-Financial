// Retrieval over each country's law corpus (laws/<code>/corpus.json, built by scripts/ingest.js).
// If the official corpus has not been downloaded yet, a small seed corpus is used and marked as such.
import { existsSync, readFileSync } from "node:fs";
import { BM25 } from "./bm25.js";

const cache = new Map();

export function loadCorpus(code) {
  if (cache.has(code)) return cache.get(code);
  const dir = new URL(`../../laws/${code}/`, import.meta.url);
  const official = new URL("corpus.json", dir);
  const seed = new URL("corpus.seed.json", dir);
  const file = existsSync(official) ? official : existsSync(seed) ? seed : null;
  if (!file) throw new Error(`No law corpus for country "${code}". Run: npm run ingest -- ${code}`);
  const corpus = JSON.parse(readFileSync(file, "utf8"));
  const entry = { ...corpus, index: new BM25(corpus.chunks), byId: new Map(corpus.chunks.map((c) => [c.id, c])) };
  cache.set(code, entry);
  console.log(`Law corpus ${code}: ${corpus.chunks.length} sections (${corpus.kind}, ${corpus.builtAt})`);
  return entry;
}

// Runs several queries and merges the results (best score per section).
export function retrieve(code, queries, { perQuery = 4, limit = 14 } = {}) {
  const corpus = loadCorpus(code);
  const best = new Map();
  for (const q of queries.filter((x) => x && x.trim())) {
    for (const { index, score } of corpus.index.search(q, perQuery)) {
      const prev = best.get(index) || 0;
      best.set(index, Math.max(prev, score) + (prev ? 0.5 : 0)); // small bonus when several queries agree
    }
  }
  return [...best.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([index], i) => ({ sourceId: `S${i + 1}`, ...corpus.chunks[index] }));
}

export const sourcesBlock = (sources) =>
  `<legal_sources>\n${sources
    .map((s) => `<source id="${s.sourceId}" ref="${s.ref}">\n${s.text}\n</source>`)
    .join("\n")}\n</legal_sources>`;

const norm = (s) =>
  s.toLowerCase().normalize("NFC")
    .replace(/[„“”"»«]/g, '"').replace(/[‘’`]/g, "'").replace(/[–—]/g, "-")
    .replace(/\s+/g, " ").trim();

// Checks every citation the AI made: the source must be one we gave it, and the quote must
// appear word for word in that source. Returns only citations that pass, with law details.
export function verifyCitations(citations = [], sources, corpusKind) {
  const byId = new Map(sources.map((s) => [s.sourceId, s]));
  const verified = [];
  let rejected = 0;
  for (const c of citations) {
    const s = byId.get(c.source_id);
    if (s && c.quote && c.quote.length >= 8 && norm(s.text).includes(norm(c.quote))) {
      verified.push({ ref: s.ref, law: s.lawTitle, quote: c.quote, url: s.url, sectionText: s.text, corpus: s.kind || corpusKind });
    } else {
      rejected++;
    }
  }
  return { verified, rejected };
}
