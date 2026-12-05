// Small in-memory BM25 index. No external services, fine for a few thousand law sections.
// Hungarian is agglutinative, so words are cut to a 6-letter prefix as a crude stem.
// Neighbouring stems are also indexed as pairs ("késede_kamat"), so legal phrases such as
// "késedelmi kamat" or "ügyleti kamat" outrank sections that merely use both words somewhere.

const STOP = new Set(["a", "az", "és", "vagy", "hogy", "nem", "is", "ha", "be", "ki", "meg", "el", "fel", "le", "egy", "által", "szerint", "esetén", "alapján", "valamint", "illetve", "the", "and", "or", "of", "to", "in"]);

// A light Hungarian stemmer: strips the commonest case endings and the -ság/-ség noun ending
// ("kezességi", "kezesként" -> "kezes"), at most twice, keeping at least 4 letters.
const SUFFIXES = ["ként", "ból", "ből", "ról", "ről", "tól", "től", "nak", "nek", "val", "vel", "ban", "ben", "hoz", "hez", "höz", "ság", "ség", "ára", "ére", "on", "en", "ön", "ot", "et", "öt", "at", "ja", "je", "i", "t", "a", "e"];
function stem(w) {
  if (/^\d+$/.test(w)) return w;
  for (let pass = 0; pass < 2; pass++) {
    const suf = SUFFIXES.find((x) => w.endsWith(x) && w.length - x.length >= 4);
    if (!suf) break;
    w = w.slice(0, -suf.length);
  }
  return w.slice(0, 6);
}

export function tokenize(text) {
  const words = (text.toLowerCase().normalize("NFC").match(/[\p{L}\p{N}]+/gu) || [])
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map(stem);
  const pairs = [];
  for (let i = 1; i < words.length; i++) {
    if (!/^\d+$/.test(words[i - 1]) && !/^\d+$/.test(words[i])) pairs.push(`${words[i - 1]}_${words[i]}`);
  }
  return words.concat(pairs);
}

export class BM25 {
  constructor(docs, { k1 = 1.4, b = 0.75 } = {}) {
    this.k1 = k1;
    this.b = b;
    this.docs = docs.map((d) => {
      const tf = new Map();
      const toks = tokenize(d.text + " " + (d.title || ""));
      for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
      return { tf, len: toks.length };
    });
    this.avgLen = this.docs.reduce((s, d) => s + d.len, 0) / Math.max(1, this.docs.length);
    this.df = new Map();
    for (const d of this.docs) for (const t of d.tf.keys()) this.df.set(t, (this.df.get(t) || 0) + 1);
  }

  idf(t) {
    const n = this.docs.length;
    const df = this.df.get(t) || 0;
    return Math.log(1 + (n - df + 0.5) / (df + 0.5));
  }

  // Returns [{ index, score }] best first.
  search(query, k = 10) {
    const q = [...new Set(tokenize(query))];
    const scores = [];
    this.docs.forEach((d, i) => {
      let s = 0;
      for (const t of q) {
        const f = d.tf.get(t);
        if (!f) continue;
        s += this.idf(t) * ((f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + (this.b * d.len) / this.avgLen)));
      }
      if (s > 0) scores.push({ index: i, score: s });
    });
    return scores.sort((a, b) => b.score - a.score).slice(0, k);
  }
}
