// Downloads a country's statutes from the official source, splits them into sections
// and writes laws/<code>/corpus.json for retrieval.
//   npm run ingest -- hu            download and build
//   npm run ingest -- hu --offline  rebuild from the saved HTML in laws/<code>/raw/
//
// njt.jog.gov.hu sends long laws (Ptk., Hpt.) with empty placeholder blocks that the page fills while
// you scroll, from /ajax/njtGetBlock.json. We fetch those blocks the same way, so the whole law is indexed.
// A plain-text copy in laws/<code>/manual/<law id>.txt, if present, is used instead of the download.
// Expected sections that are still missing fall back to the seed corpus, each marked kind "seed".
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { getJurisdiction } from "../src/jurisdictions/index.js";

const code = process.argv[2] || "hu";
const offline = process.argv.includes("--offline");
const j = getJurisdiction(code);
const dir = new URL(`../laws/${code}/`, import.meta.url);
mkdirSync(new URL("raw/", dir), { recursive: true });

// Sections we expect to find; a missing one usually means the page was cut off or its layout changed.
const EXPECTED = {
  fhtv: ["17/A", "17/B", "17/F", "21", "24"],
  ptk: ["6:78", "6:102", "6:103", "6:104", "6:105", "6:186", "6:383"],
  hpt: ["267", "279", "288"],
  thm: ["2"],
  khr: ["11"],
  panasz: ["1"],
};
const UA = { "user-agent": "contract-analyser-ingest/0.1" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Fills the lazy-loaded blocks of an njt page: each "pH borderStart" placeholder marks a block whose
// content starts at data-show-order; the block ends where the next one starts.
async function fillLazyBlocks(html, njtId) {
  const re = /<div id="([^"]+)" class="pH borderStart" data-show-order="(\d+)"[^>]*>/g;
  const marks = [...html.matchAll(re)];
  if (!marks.length) return html;
  const lastAttr = html.match(/data-last-show-order="(\d+)"/);
  const parts = [];
  let pos = 0;
  for (let i = 0; i < marks.length; i++) {
    const start = +marks[i][2];
    const last = i + 1 < marks.length ? +marks[i + 1][2] - 1 : lastAttr ? +lastAttr[1] : start + 999;
    let block = "";
    for (let attempt = 1; attempt <= 3 && !block; attempt++) {
      try {
        const res = await fetch("https://njt.jog.gov.hu/ajax/njtGetBlock.json", {
          method: "POST",
          headers: { ...UA, "content-type": "application/json; charset=utf-8", "x-requested-with": "XMLHttpRequest" },
          body: JSON.stringify({ documentId: njtId, data: [{ start, last }] }),
        });
        if (res.ok) block = await res.text();
      } catch { /* retry */ }
      if (!block) await sleep(1000 * attempt);
    }
    if (!block) throw new Error(`block ${start}-${last} of ${njtId} could not be loaded`);
    parts.push(html.slice(pos, marks[i].index), block);
    pos = marks[i].index;
    process.stdout.write(".");
    await sleep(150);
  }
  parts.push(html.slice(pos));
  process.stdout.write(` ${marks.length} blocks `);
  return parts.join("");
}
const MAX_CHARS = 3000;

function htmlToText(html) {
  // The law ends where the page's side panels start; the rest is navigation and the cookie banner.
  const end = html.indexOf('<div class="versionWindow');
  if (end > 0) html = html.slice(0, end);
  return html
    .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, "")
    // Footnote markers ("288. §832 (1)833") and the footnote texts would break word-for-word quotes.
    .replace(/<sup class="fnSup"[^>]*>[\s\S]*?<\/sup>/gi, "")
    .replace(/<div class="footnote"[^>]*>[\s\S]*?<\/div>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h\d|li|tr|section|article)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

// Sections start with "12. §", "6:102. §" or "17/A. §"; annexes with "1. melléklet a ..." (section "M1").
function splitSections(text) {
  const re = /^\s*(?:(\d+(?::\d+)?(?:\/[A-Z]{1,2})?)\.\s*§|(\d+)\. melléklet az? )/gm;
  const marks = [...text.matchAll(re)];
  return marks.map((m, i) => ({
    section: m[1] || `M${m[2]}`,
    // Headings of the next part ("HETEDIK KÖNYV", "I. CÍM") come before its first section; drop them here.
    text: text.slice(m.index, i + 1 < marks.length ? marks[i + 1].index : undefined).trim()
      .replace(/(\n[^\n\p{Ll}]*)+$/u, ""),
  }));
}

// Long sections are split at their numbered paragraphs "(1)", "(2)" ..., or at line breaks if a
// single paragraph is still too long (e.g. long lists of definitions).
function chunkSection(sec) {
  if (sec.text.length <= MAX_CHARS) return [{ ...sec, para: null }];
  const parts = sec.text.split(/\n(?=\(\d+[a-z]?\)\s)/)
    .flatMap((p) => (p.length > MAX_CHARS ? p.split("\n") : [p]));
  const out = [];
  let buf = "";
  for (const p of parts) {
    if (buf && buf.length + p.length > MAX_CHARS) { out.push(buf); buf = ""; }
    buf += (buf ? "\n" : "") + p;
  }
  if (buf) out.push(buf);
  return out.map((t, i) => ({ section: sec.section, text: t, para: out.length > 1 ? i + 1 : null }));
}

const seedFile = new URL("corpus.seed.json", dir);
const seed = existsSync(seedFile) ? JSON.parse(readFileSync(seedFile, "utf8")) : null;
const chunks = [];
let problems = 0;
for (const law of j.laws) {
  const url = `https://njt.jog.gov.hu/jogszabaly/${law.njt}`;
  const rawFile = new URL(`raw/${law.id}.html`, dir);
  let html;
  const manualFile = new URL(`manual/${law.id}.txt`, dir);
  if (existsSync(manualFile)) {
    html = null;
    console.log(`${law.short}: using manual text laws/${code}/manual/${law.id}.txt`);
  } else if (offline) {
    if (!existsSync(rawFile)) { console.warn(`! ${law.id}: no saved HTML, skipped`); problems++; continue; }
    html = readFileSync(rawFile, "utf8");
  } else {
    process.stdout.write(`Downloading ${law.short} ${url} ... `);
    const res = await fetch(url, { headers: UA });
    if (!res.ok) { console.log(`HTTP ${res.status}`); problems++; continue; }
    html = await fillLazyBlocks(await res.text(), law.njt);
    writeFileSync(rawFile, html);
    console.log(`${(html.length / 1024).toFixed(0)} KB`);
  }
  const text = html === null ? readFileSync(manualFile, "utf8") : htmlToText(html);
  const effective = html === null ? null : (html.match(/(\d{4}\.\s?\d{2}\.\s?\d{2}\.)\s*[-–]/) || [])[1] || null;
  let sections = splitSections(text);
  if (law.keepSections) sections = sections.filter((s) => law.keepSections.test(s.section));
  // Keep the first occurrence of each section number (tables of contents can repeat headings).
  const seen = new Set();
  sections = sections.filter((s) => !seen.has(s.section) && seen.add(s.section) && s.text.length > 20);
  for (const sec of sections) {
    for (const c of chunkSection(sec)) {
      chunks.push({
        id: `${law.id}-${c.section}${c.para ? `-p${c.para}` : ""}`,
        law: law.id,
        lawTitle: `${law.short} – ${law.title}`,
        ref: `${law.short} ${c.section.startsWith("M") ? `${c.section.slice(1)}. melléklet` : `${c.section}. §`}${c.para ? ` (part ${c.para})` : ""}`,
        section: c.section,
        text: c.text,
        url,
        effective,
        kind: "official",
      });
    }
  }
  const missing = (EXPECTED[law.id] || []).filter((s) => !seen.has(s));
  console.log(`  ${law.short}: ${sections.length} sections${missing.length ? `, MISSING expected: ${missing.join(", ")}` : ", all expected sections found"}`);
  if (missing.length) problems++;
  // Seed fallback: every seed section of this law that the download did not provide.
  if (seed) {
    const fill = seed.chunks.filter((c) => c.law === law.id && !seen.has(c.section));
    for (const c of fill) chunks.push({ ...c, kind: "seed" });
    if (fill.length) console.log(`  ${law.short}: added ${fill.length} SEED section(s) as fallback (not official): ${fill.map((c) => c.section).join(", ")}`);
  }
}

if (!chunks.length) { console.error("No sections extracted; corpus not written."); process.exit(1); }
const seedCount = chunks.filter((c) => c.kind === "seed").length;
const corpus = { country: code, kind: seedCount ? "official+seed" : "official", source: "njt.jog.gov.hu", seedSections: seedCount, builtAt: new Date().toISOString(), chunks };
writeFileSync(new URL("corpus.json", dir), JSON.stringify(corpus));
console.log(`\nWrote laws/${code}/corpus.json: ${chunks.length} chunks.${problems ? ` ${problems} problem(s) above, check them.` : ""}`);
