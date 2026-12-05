// Replaces personal data with consistent aliases before the text goes to the AI,
// and puts the real values back into the AI's answer. The mapping lives only in
// memory for one request and is never stored or sent anywhere.
// What counts as personal data is country-specific: see jurisdictions/<code>/index.js `pii`.

const UPPER = "A-ZÁÉÍÓÖŐÚÜŰÄËÏÖÜÀÂÇÈÊÎÔÙÛ";
const LOWER = "a-záéíóöőúüűäëïöüàâçèêîôùûß";
const WORD = `[${UPPER}][${LOWER}]+(?:-[${UPPER}][${LOWER}]+)?`;
// "dr. Kovács Anna", "Kovács-Nagy Éva Mária"
const PERSON_NAME = `(?:(?:dr|Dr|ifj|id|özv)\\.\\s+)?${WORD}(?:\\s+${WORD}){1,3}`;

function findNames(text, pii) {
  const names = new Set();
  // "Adós: Kovács Anna", "**Adós:** Kovács Anna"
  const re = new RegExp(`(?:${pii.nameLabels.join("|")})\\**\\s*:\\s*\\**\\s*(${PERSON_NAME})([^,.;\\n]*)`, "g");
  for (const m of text.matchAll(re)) {
    if (!pii.companyHint.test(m[1] + m[2])) names.add(m[1]);
  }
  // Letters: "Tisztelt Kovács Anna!" (a bank's reply addresses the customer by name).
  if (pii.salutations?.length) {
    const sal = new RegExp(`(?:${pii.salutations.join("|")})\\s+(${PERSON_NAME})(?=\\s*[!,:\\n])`, "g");
    for (const m of text.matchAll(sal)) if (!pii.companyHint.test(m[1])) names.add(m[1]);
  }
  return names;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function pseudonymize(text, pii, extraNames = []) {
  const toAlias = new Map(); // real value -> alias
  const counters = {};
  const aliasFor = (type, value) => {
    if (!toAlias.has(value)) {
      counters[type] = (counters[type] || 0) + 1;
      toAlias.set(value, `[${type}_${counters[type]}]`);
    }
    return toAlias.get(value);
  };

  let out = text;
  for (const { type, re } of pii.patterns) {
    out = out.replace(new RegExp(re.source, re.flags), (v) => aliasFor(type, v));
  }
  // Names: every occurrence of a detected name, longest first.
  const names = [...findNames(out, pii), ...extraNames.filter(Boolean)].sort((a, b) => b.length - a.length);
  for (const name of names) {
    const alias = aliasFor("PERSON", name);
    out = out.replace(new RegExp(`(?<![${LOWER}${UPPER}])${escapeRe(name)}(?![${LOWER}${UPPER}])`, "g"), alias);
  }

  const toReal = new Map([...toAlias].map(([real, alias]) => [alias, real]));
  return {
    text: out,
    restore: (value) => restoreDeep(value, toReal),
    summary: Object.entries(counters).map(([type, count]) => ({ type, count })),
  };
}

function restoreDeep(value, toReal) {
  if (typeof value === "string") return value.replace(/\[[A-Z_]+_\d+\]/g, (a) => toReal.get(a) ?? a);
  if (Array.isArray(value)) return value.map((v) => restoreDeep(v, toReal));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, restoreDeep(v, toReal)]));
  }
  return value;
}
