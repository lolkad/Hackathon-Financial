// Downloads a country's statutes from the official source, splits them into sections
// and writes laws/<code>/corpus.json for retrieval.
//   npm run ingest -- hu            download and build
//   npm run ingest -- hu --offline  rebuild from the saved HTML in laws/<code>/raw/
//
// njt.jog.gov.hu serves only the first part of very long laws to visitors who are not logged in
// (e.g. Ptk., Hpt.). For those, put the official text as plain text in laws/<code>/manual/<law id>.txt
// (copied from njt while logged in, or from the official PDF); it is used instead of the download.
// Expected sections that are still missing fall back to the seed corpus, each marked kind "seed".
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { getJurisdiction } from "../src/jurisdictions/index.js";

const code = process.argv[2] || "hu";
const offline = process.argv.includes("--offline");
const j = getJurisdiction(code);
const dir = new URL(`../laws/${code}/`, import.meta.url);
mkdirSync(new URL("raw/", dir), { recursive: true });

// Sections we expect to find; a missing one usually means the page was cut off or its layout changed.
const EXPECTED = { fhtv: ["17/A", "17/B", "21", "24"], ptk: ["6:102", "6:103", "6:104"], hpt: ["288"] };
const MAX_CHARS = 3000;

function htmlToText(html) {
  return html
    .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, "")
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

function splitSections(text) {
  const re = /^\s*(\d+(?::\d+)?(?:\/[A-Z]{1,2})?)\.\s*§/gm;
  const marks = [...text.matchAll(re)];
  return marks.map((m, i) => ({
    section: m[1],
    text: text.slice(m.index, i + 1 < marks.length ? marks[i + 1].index : undefined).trim(),
  }));
}

// Long sections are split at their numbered paragraphs "(1)", "(2)" ...
function chunkSection(sec) {
  if (sec.text.length <= MAX_CHARS) return [{ ...sec, para: null }];
  const parts = sec.text.split(/\n(?=\(\d+[a-z]?\)\s)/);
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
    const res = await fetch(url, { headers: { "user-agent": "contract-analyser-ingest/0.1" } });
    if (!res.ok) { console.log(`HTTP ${res.status}`); problems++; continue; }
    html = await res.text();
    writeFileSync(rawFile, html);
    console.log(`${(html.length / 1024).toFixed(0)} KB`);
  }
  const text = html === null ? readFileSync(manualFile, "utf8") : htmlToText(html);
  const effective = html === null ? null : (html.match(/(\d{4}\.\s?\d{2}\.\s?\d{2}\.)\s*[-–]/) || [])[1] || null;
  if (html && /lazyModeLoggedOut/.test(html)) console.log(`  ${law.short}: the site served only part of this law (not logged in).`);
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
        ref: `${law.short} ${c.section}. §${c.para ? ` (part ${c.para})` : ""}`,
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
