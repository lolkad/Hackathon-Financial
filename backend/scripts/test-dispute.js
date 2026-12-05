// Dispute flow check. Part 1 runs offline: deadline facts against the law corpus, timeline and
// next-step rules, aliasing of the fixture replies. Part 2 needs a running backend (PORT, default 3001):
// reply review and dispute analysis for each fixture reply (fixtures/dispute/).
// In demo mode part 2 only checks shapes and honesty rules; with an API key it also checks the outcomes.
import { readFileSync } from "node:fs";
import { getJurisdiction } from "../src/jurisdictions/index.js";
import { legalFacts } from "../src/legalFacts.js";
import { caseTimeline } from "../src/timeline.js";
import { pseudonymize } from "../src/pseudonymize.js";

const j = getJurisdiction("hu");
const dir = new URL("../fixtures/dispute/", import.meta.url);
const expected = JSON.parse(readFileSync(new URL("expected.json", dir), "utf8"));
const sample = JSON.parse(readFileSync(new URL("../src/sample-response.json", import.meta.url), "utf8"));
const risks = sample.risks.filter((r) => expected.risks.includes(r.id));
let fails = 0;
const check = (ok, label) => { console.log(`${ok ? "OK  " : "FAIL"} ${label}`); if (!ok) fails++; };

// ---- Part 1: offline
console.log("Legal facts (quotes checked against the corpus):");
const facts = legalFacts(j);
for (const [k, f] of Object.entries(facts.deadlines)) check(f.verified, `deadline ${k}: ${f.value} ${f.unit} (${f.source})`);
for (const [k, p] of Object.entries(facts.procedures)) {
  for (const f of [...p.facts, p.warn]) check(f.verified, `${k}: ${f.source}`);
}

console.log("\nTimeline and next-step rules:");
const DAY = 864e5;
const now = Date.parse("2026-12-05T12:00:00Z");
const ago = (d) => new Date(now - d * DAY).toISOString();
const reply = readFileSync(new URL("reply-partial.txt", dir), "utf8");
const cases = [
  ["not sent", { stage: "letter" }, "send_complaint", null],
  ["sent 10 days ago, no reply", { stage: "waiting", sentAt: ago(10) }, "wait", 20],
  ["sent 40 days ago, no reply", { stage: "waiting", sentAt: ago(40) }, "mnb", -10],
  ["sent 40 days ago, received 15 days later", { stage: "waiting", sentAt: ago(40), receivedAt: ago(25) }, "wait", 5],
  ["reply received", { stage: "review", sentAt: ago(20), reply }, null, 10],
  ["PBT filed 30 days ago", { stage: "escalated", sentAt: ago(80), reply, escalation: { type: "pbt", at: ago(30) } }, "wait", null],
  ["closed", { stage: "closed", sentAt: ago(80), reply }, "close", -50],
];
for (const [label, c, path, replyLeft] of cases) {
  const t = caseTimeline(c, j, now);
  check((t.next?.path ?? null) === path && (replyLeft == null || t.replyDaysLeft === replyLeft), `${label} -> ${t.next?.path ?? "depends on the reply"}${t.replyDaysLeft != null ? `, reply deadline ${t.replyDaysLeft} day(s)` : ""}`);
}
const pbt = caseTimeline(cases[5][1], j, now).items.find((i) => i.kind === "deadline" && /Arbitration/.test(i.label));
check(pbt?.daysLeft === 60 && pbt.fact.verified, `PBT deadline: ${pbt?.date}, ${pbt?.daysLeft} day(s) left, source ${pbt?.fact.source}`);
check(caseTimeline(cases[1][1], j, now).assumptions.length === 1, "unknown delivery date is stated as an assumption");

console.log("\nAliasing of the fixture replies:");
for (const [name, e] of Object.entries(expected.replies)) {
  if (!e.pii) continue;
  const text = readFileSync(new URL(`reply-${name}.txt`, dir), "utf8");
  const p = pseudonymize(text, j.pii);
  const leaked = e.pii.filter((v) => p.text.includes(v));
  check(!leaked.length, `${name}: ${leaked.length ? `LEAK ${leaked.join(", ")}` : `no personal data left (${p.summary.map((s) => `${s.count} ${s.type}`).join(", ")})`}`);
}

// ---- Part 2: running backend
const port = process.env.PORT || 3001;
const base = `http://localhost:${port}`;
const post = async (path, body) => {
  const res = await fetch(`${base}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json();
  if (!res.ok) throw new Error(`${path} ${res.status}: ${json.error}`);
  return json;
};
// Words that would turn guidance into a prediction (SPEC: no outcome predictions).
const PREDICTION = /\b(you will win|you('| a)re (likely|certain|sure) to (win|succeed)|(high|good|strong|low) chances?|likely to (win|succeed)|\d+ ?% (chance|likely))\b/i;

let health;
try { health = await (await fetch(`${base}/api/health`)).json(); } catch { health = null; }
if (!health) {
  console.log(`\nPart 2 skipped: no backend on :${port}. Start it (npm run dev) and run again.`);
} else {
  const ai = !health.demoMode;
  console.log(`\nAgainst the backend on :${port} (${ai ? "AI" : "demo mode: outcomes not checked"}):`);
  for (const [name, e] of Object.entries(expected.replies)) {
    const text = readFileSync(new URL(`reply-${name}.txt`, dir), "utf8");
    const review = await post("/api/review-reply", { risks, reply: text, daysSinceSent: 20, country: "hu" });
    if (ai) check(e.outcome.includes(review.outcome), `${name}: review outcome ${review.outcome}`);
    check(review.points?.length === risks.length, `${name}: review lists ${review.points?.length} of ${risks.length} points`);
    const c = { contractType: "personal loan", institution: "VillámKölcsön Pénzügyi Zrt.", country: "hu", risks, loanTerms: sample.loan_terms, stage: "review", sentAt: ago(20), reply: text, review: { summary: review.summary }, events: [{ at: ago(25), text: "Dispute started." }, { at: ago(20), text: "Complaint sent." }] };
    const a = await post("/api/dispute-analysis", { case: c, country: "hu" });
    if (ai) check(e.next.includes(a.recommended_path), `${name}: recommended path ${a.recommended_path}`);
    for (const id of e.conceded || []) if (ai) check(a.issues.find((i) => i.risk_id === id)?.status === "conceded", `${name}: ${id} conceded`);
    for (const id of e.not_addressed || []) if (ai) check(a.issues.find((i) => i.risk_id === id)?.status === "not_answered", `${name}: ${id} not answered`);
    const unbacked = a.issues.filter((i) => i.support === "law_supports_you" && !i.legal_basis.length && i.status !== "conceded");
    check(!unbacked.length, `${name}: every "law supports you" has a verified quote (${a.overview.law_supports_you} supported, ${a.overview.partly} partly, ${a.overview.unclear} unclear)`);
    const words = JSON.stringify([a.summary, a.where_you_stand, a.settlement, a.path_reason, a.issues.map((i) => [i.your_argument, i.counter]), review.summary, review.explanation]);
    const m = words.match(PREDICTION);
    check(!m, `${name}: no outcome prediction${m ? ` (found "${m[0]}")` : ""}`);
    check(a.timeline?.items?.some((i) => i.kind === "deadline"), `${name}: timeline with deadlines`);
  }
}

console.log(fails ? `\n${fails} check(s) failed.` : "\nAll dispute checks passed.");
process.exit(fails ? 1 : 0);
