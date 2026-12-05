// Checks that each risk's contract quote is really in the document, so the app never shows a quote
// the AI misspelled (e.g. "teljas tartozás" for "teljes tartozás"). Exact matches (ignoring spacing,
// markdown and quote-mark style) are kept; a near match is replaced by the document's own text; a quote
// with no close match is flagged instead of being shown as the contract's words.

// Normalised form + map back to the original string's indices.
function normalize(s) {
  let out = "";
  const map = [];
  let space = false;
  for (let i = 0; i < s.length; i++) {
    let ch = s[i];
    if (ch === "*" || ch === "_" || ch === "`") continue; // markdown emphasis in .md contracts
    if (/\s/.test(ch)) {
      if (space || !out.length) continue;
      space = true;
      ch = " ";
    } else {
      space = false;
      ch = ch.toLowerCase().replace(/[„”“"]/g, '"').replace(/[‚‘’']/g, "'").replace(/[–—]/g, "-");
    }
    out += ch;
    map.push(i);
  }
  if (out.endsWith(" ")) { out = out.slice(0, -1); map.pop(); }
  return { out, map };
}

// Best approximate occurrence of `p` in `t` (Sellers' algorithm): the substring with the fewest edits.
function approxFind(t, p) {
  const m = p.length;
  let prev = Array.from({ length: m + 1 }, (_, i) => i);
  let prevStart = new Array(m + 1).fill(0);
  let best = { dist: Infinity, start: 0, end: 0 };
  for (let j = 1; j <= t.length; j++) {
    const cur = [0];
    const curStart = [j];
    for (let i = 1; i <= m; i++) {
      const sub = prev[i - 1] + (p[i - 1] === t[j - 1] ? 0 : 1);
      const del = prev[i] + 1; // skip a text char
      const ins = cur[i - 1] + 1; // skip a pattern char
      if (sub <= del && sub <= ins) { cur[i] = sub; curStart[i] = prevStart[i - 1]; }
      else if (del <= ins) { cur[i] = del; curStart[i] = prevStart[i]; }
      else { cur[i] = ins; curStart[i] = curStart[i - 1]; }
    }
    if (cur[m] < best.dist) best = { dist: cur[m], start: curStart[m], end: j };
    prev = cur;
    prevStart = curStart;
  }
  return best;
}

export function checkQuote(quote, doc) {
  const q = normalize(quote || "").out;
  if (q.length < 4) return { status: "not_found" };
  const exact = doc.out.indexOf(q);
  // The document's own words, without "**" so they match the text the frontend displays (cleanText).
  const slice = (a, b) => doc.text.slice(doc.map[a], doc.map[b - 1] + 1).replace(/\*\*/g, "");
  if (exact >= 0) return { status: "exact", text: slice(exact, exact + q.length) };
  const { dist, start, end } = approxFind(doc.out, q);
  // A few typos are fine; anything looser is probably a paraphrase.
  if (dist <= Math.max(2, Math.floor(q.length * 0.06)) && end > start) return { status: "corrected", text: slice(start, end), edits: dist };
  return { status: "not_found" };
}

// Sets risk.quote to the document's own words where possible, with quote_check: exact | corrected | not_found.
export function verifyContractQuotes(analysis, text) {
  const n = normalize(text || "");
  const doc = { text, out: n.out, map: n.map };
  let corrected = 0;
  let missing = 0;
  const risks = (analysis.risks || []).map((r) => {
    const c = checkQuote(r.quote, doc);
    if (c.status === "corrected") corrected++;
    if (c.status === "not_found") missing++;
    return c.status === "not_found"
      ? { ...r, quote_check: "not_found" }
      : { ...r, quote: c.text, quote_check: c.status, ...(c.status === "corrected" && { quote_ai: r.quote }) };
  });
  return { ...analysis, risks, _quotes: { corrected, not_found: missing } };
}
