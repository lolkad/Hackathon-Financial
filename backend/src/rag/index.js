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

// All chunks of a section ("fhtv-24" also matches "fhtv-24-p1", "fhtv-24-p2").
export const chunksFor = (code, sectionId) =>
  loadCorpus(code).chunks.filter((ch) => ch.id === sectionId || ch.id.startsWith(`${sectionId}-p`));

// Core sections of the topics a text touches, from the country's `coreSections`
// (e.g. any loan contract that mentions prepayment gets the prepayment rule).
export function coreSectionIds(j, { text = "", topics = [] } = {}) {
  const ids = [];
  for (const [topic, def] of Object.entries(j.coreSections || {})) {
    if (topics.includes(topic) || (text && def.detect.test(text))) ids.push(...def.sections);
  }
  return [...new Set(ids)];
}

// Runs several queries and merges them by reciprocal rank fusion, so every query's best match
// gets a fair chance instead of a few generic sections that weakly match many queries.
// `pin` lists section ids that always come first (they count toward `limit`, at most `maxPinned`).
export function retrieve(code, queries, { perQuery = 4, limit = 14, pin = [], maxPinned = 10 } = {}) {
  const corpus = loadCorpus(code);
  const pinned = [...new Set(pin)].flatMap((id) => chunksFor(code, id)).slice(0, maxPinned);
  const pinnedIds = new Set(pinned.map((c) => c.id));
  const fused = new Map();
  for (const q of queries.filter((x) => x && x.trim())) {
    corpus.index.search(q, perQuery).forEach(({ index }, rank) => {
      fused.set(index, (fused.get(index) || 0) + 1 / (rank + 3));
    });
  }
  const found = [...fused.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([index]) => corpus.chunks[index])
    .filter((c) => !pinnedIds.has(c.id));
  return [...pinned, ...found]
    .slice(0, Math.max(limit, pinned.length))
    .map((c, i) => ({ sourceId: `S${i + 1}`, ...c }));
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
