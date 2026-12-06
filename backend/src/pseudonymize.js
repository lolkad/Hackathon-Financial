// Replaces personal data with consistent aliases before the text goes to the AI,
// and puts the real values back into the AI's answer. The mapping lives only in
// memory for one request and is never stored or sent anywhere.
// What counts as personal data is country-specific: see jurisdictions/<code>/index.js `pii`.

const UPPER = "A-ZÁÉÍÓÖŐÚÜŰÄËÏÖÜÀÂÇÈÊÎÔÙÛ";
const LOWER = "a-záéíóöőúüűäëïöüàâçèêîôùûß";
const WORD = `[${UPPER}][${LOWER}]+(?:-[${UPPER}][${LOWER}]+)?`;
// "dr. Kovács Anna", "Kovács-Nagy Éva Mária"
const PERSON_NAME = `(?:(?:dr|Dr|ifj|id|özv)\\.\\s+)?${WORD}(?:\\s+${WORD}){1,3}`;

// "Anyja neve" and "anyja neve" both count as the label; the rest of the label stays case-sensitive.
const labelRe = (l) => `[${l[0].toUpperCase()}${l[0].toLowerCase()}]${escapeRe(l.slice(1))}`;

function findNames(text, pii) {
  const names = new Set();
  // "Adós: Kovács Anna", "**Adós:** Kovács Anna", "Tanú 2: Horváth Éva", "anyja neve: Nagy Mária"
  const re = new RegExp(`(?:${pii.nameLabels.map(labelRe).join("|")})(?:\\s*\\d+\\.?)?\\**\\s*:\\s*\\**\\s*(${PERSON_NAME})([^,.;(\\n]*)`, "g");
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
  // One alias per real value: the same account written as an IBAN, with dashes or with
  // spaces must get the same alias, or the AI reports "two different accounts".
  // Patterns may define `key(value)` to normalise the value before it is compared.
  const byKey = new Map(); // type:key -> alias
  const toReal = new Map(); // alias -> first spelling seen, used to restore the answer
  const counters = {};
  const aliasFor = (type, value, key = value) => {
    const k = `${type}:${key}`;
    if (!byKey.has(k)) {
      counters[type] = (counters[type] || 0) + 1;
      const alias = `[${type}_${counters[type]}]`;
      byKey.set(k, alias);
      toReal.set(alias, value);
    }
    return byKey.get(k);
  };

  let out = text;
  for (const { type, re, key } of pii.patterns) {
    out = out.replace(new RegExp(re.source, re.flags), (v) => aliasFor(type, v, key ? key(v) : v));
  }
  // Names: every occurrence of a detected name, longest first.
  const names = [...findNames(out, pii), ...extraNames.filter(Boolean)].sort((a, b) => b.length - a.length);
  for (const name of names) {
    const alias = aliasFor("PERSON", name);
    out = out.replace(new RegExp(`(?<![${LOWER}${UPPER}])${escapeRe(name)}(?![${LOWER}${UPPER}])`, "g"), alias);
  }

  return {
    text: out,
    restore: (value) => restoreDeep(value, toReal),
    // Counts of distinct values per type, and each alias with the value it hides. Both go
    // back only to the user's own browser (to show what was hidden), never to the AI.
    summary: Object.entries(counters).map(([type, count]) => ({ type, count })),
    aliases: [...toReal].map(([alias, value]) => ({ alias, value, type: alias.slice(1, alias.lastIndexOf("_")) })),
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
