// Registry of supported countries. Add a folder (e.g. ./at) and register it here.
import hu from "./hu/index.js";

const ALL = { hu };
export const DEFAULT_COUNTRY = "hu";

export function getJurisdiction(code = DEFAULT_COUNTRY) {
  const j = ALL[String(code || DEFAULT_COUNTRY).toLowerCase()];
  if (!j) throw Object.assign(new Error(`Country not supported yet: ${code}`), { status: 400 });
  return j;
}

// Public description for the frontend (no regexes).
export const listJurisdictions = () =>
  Object.values(ALL).map((j) => ({
    code: j.code, name: j.name, flag: j.flag, status: j.status,
    laws: j.laws.map(({ id, short, title, titleEn }) => ({ id, short, title, titleEn })),
    deadlines: j.deadlines, helpLinks: j.helpLinks, escalation: j.escalation, lending: j.lending,
  }));
