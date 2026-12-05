// Dispute case helpers: AI complaint letter and AI review of the bank's reply.
// Personal data is aliased before the AI call and restored afterwards, as in analyze.js.
import Anthropic from "@anthropic-ai/sdk";
import { pseudonymize } from "./pseudonymize.js";
import { demoMode, AnalysisError } from "./analyze.js";
import { getJurisdiction } from "./jurisdictions/index.js";
import { retrieve, sourcesBlock, verifyCitations, loadCorpus, coreSectionIds } from "./rag/index.js";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
const str = { type: "string" };
const citations = {
  type: "array",
  items: { type: "object", properties: { source_id: str, quote: str }, required: ["source_id", "quote"], additionalProperties: false },
};

const CITE_RULE = `Legal basis: you get numbered law passages in <legal_sources>. Make legal statements ONLY from these passages, never from memory. In "legal_basis" list the passages you relied on: "source_id" (e.g. "S2") and "quote", a short phrase (8-200 characters) copied exactly from that passage. The server checks every quote against the law text and drops any that do not match.`;

const rules = (j) => `Jurisdiction: ${j.name}. ${j.promptNotes}
Deadlines used by the app: ${Object.values(j.deadlines).map((d) => `${d.note} (${d.source})`).join(" ")}
${CITE_RULE}`;

const letterSystem = (j) => `You write complaint letters from a consumer to a financial institution in ${j.name}.
- "body" is the letter to send, in formal but plain ${j.letterLanguage}, because it goes to an institution in ${j.name}. "body_en" is a faithful English translation so the user understands what they send. "subject" is the Hungarian subject line, "subject_en" its translation.
- Use the placeholders {{NAME}}, {{ADDRESS}}, {{CONTRACT_NO}}, {{DATE}}, {{INSTITUTION}} where the consumer's or the institution's details go, in both versions; the app fills them in locally.
- Aliases like [PERSON_1] stand for personal data; keep them exactly as written.
- For each problem: cite the contract clause, say briefly why it is objectionable, refer to the law section from <legal_sources> that supports it (e.g. "Fhtv. 24. §"), and state a concrete request (e.g. correct the fee, recalculate, remove the clause, written explanation).
- Ask for a reasoned written answer within the legal deadline. Do not threaten; you may mention that otherwise the consumer can turn to the arbitration board or the supervisory authority.
- Cite only sections that appear in <legal_sources>. About 250-400 words per version.
${rules(j)}`;

const reviewSystem = (j) => `You help a consumer understand the reply their bank or lender in ${j.name} sent to their complaint. The reply is usually in ${j.letterLanguage}; answer in plain English.
- Short and calm. Aliases like [PERSON_1] stand for personal data; keep them as written.
- Never predict the outcome or the chances of a later procedure. Describe what the reply says and does not say.
- "points": one entry per point of the original complaint, in order: "title" (the point), "bank_position" (what the reply says about it, or "Not mentioned"), "addressed": "yes" if the reply answers it with reasons, "partly" if it answers without reasons or only in general terms (e.g. "it is in the general terms"), "no" if the reply does not deal with it.
- "outcome": "accepted" if the institution accepted the requests, "partial" if partly, "rejected" if rejected, "unclear" if unclear.
- "recommended_next": "close" (the problem is solved), "pbt" (a contract dispute remains: Financial Arbitration Board), "mnb" (the institution likely broke a rule, e.g. ignored the deadline or did not answer the points), "new_complaint" (ask again with clarifications).
- "next_steps": 2-4 concrete actions.
${rules(j)}`;

const letterSchema = {
  type: "object",
  properties: { subject: str, subject_en: str, body: str, body_en: str, legal_basis: citations },
  required: ["subject", "subject_en", "body", "body_en", "legal_basis"],
  additionalProperties: false,
};
const reviewSchema = {
  type: "object",
  properties: {
    summary: str,
    outcome: { type: "string", enum: ["accepted", "partial", "rejected", "unclear"] },
    unanswered_points: { type: "array", items: str },
    points: {
      type: "array",
      items: {
        type: "object",
        properties: { title: str, bank_position: str, addressed: { type: "string", enum: ["yes", "partly", "no"] } },
        required: ["title", "bank_position", "addressed"],
        additionalProperties: false,
      },
    },
    recommended_next: { type: "string", enum: ["close", "pbt", "mnb", "new_complaint"] },
    explanation: str,
    next_steps: { type: "array", items: str },
    legal_basis: citations,
  },
  required: ["summary", "outcome", "unanswered_points", "points", "recommended_next", "explanation", "next_steps", "legal_basis"],
  additionalProperties: false,
};

async function callClaude(system, userText, schema) {
  const client = new Anthropic();
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 8000,
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: userText }],
    output_config: { effort: "low", format: { type: "json_schema", schema } },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });
  if (response.stop_reason === "refusal") throw new AnalysisError("The AI declined to process this.", 502);
  const block = response.content.find((b) => b.type === "text");
  if (!block) throw new AnalysisError("Empty AI response.", 502);
  return JSON.parse(block.text);
}

const describeRisks = (risks) =>
  risks.map((r, i) => `${i + 1}. ${r.title} (${r.clause_ref}): "${r.quote}" - ${r.explanation}`).join("\n");

// Law passages relevant to the disputed points (and to complaint handling in general).
function sourcesFor(j, risks, extra = "") {
  const queries = [
    ...risks.map((r) => `${r.quote} ${r.title} ${j.topicQueries[r.category] || ""}`),
    j.topicQueries.complaint,
    extra,
  ];
  const pin = coreSectionIds(j, { topics: [...risks.map((r) => r.category), "complaint"] });
  return retrieve(j.code, queries, { perQuery: 3, limit: 14, pin, maxPinned: 8 });
}

function withVerifiedBasis(out, sources, j) {
  const { verified, rejected } = verifyCitations(out.legal_basis, sources, loadCorpus(j.code).kind);
  return { ...out, legal_basis: verified, _citations: { rejected } };
}

export async function draftComplaint({ contractType = "contract", risks = [], note = "", country }) {
  if (!risks.length) throw new AnalysisError("Pick at least one clause to dispute.", 422);
  const j = getJurisdiction(country);
  const raw = `Contract type: ${contractType}\n\nDisputed points:\n${describeRisks(risks)}\n\nConsumer's note: ${note || "-"}`;
  const pseudo = pseudonymize(raw, j.pii);
  const sources = sourcesFor(j, risks);
  if (demoMode()) {
    const basis = risks.flatMap((r) => r.legal_basis || []);
    return { ...demoLetter(contractType, risks), legal_basis: basis, _source: "demo" };
  }
  const out = await callClaude(letterSystem(j), `${sourcesBlock(sources)}\n\nWrite the complaint letter.\n\n${pseudo.text}`, letterSchema);
  return { ...withVerifiedBasis(pseudo.restore(out), sources, j), _source: "ai" };
}

export async function reviewReply({ risks = [], reply = "", daysSinceSent, country, names = [] }) {
  if (reply.trim().length < 20) throw new AnalysisError("Paste the bank's reply.", 422);
  const j = getJurisdiction(country);
  const raw = `Points of the original complaint:\n${describeRisks(risks)}\n\nDays since the complaint was sent: ${daysSinceSent ?? "unknown"}\n\nThe institution's reply:\n<reply>\n${reply}\n</reply>`;
  // The customer's own name (typed in the case) is hidden too, wherever it appears in the reply.
  const pseudo = pseudonymize(raw, j.pii, [].concat(names).filter((n) => typeof n === "string"));
  const sources = sourcesFor(j, risks, reply.slice(0, 2000));
  if (demoMode()) {
    const all = loadCorpus(j.code).chunks.map((c, i) => ({ sourceId: `D${i}`, ...c }));
    const pick = (ref, quote) => ({ source_id: all.find((c) => c.ref === ref)?.sourceId, quote });
    const demo = { ...DEMO_REVIEW, points: demoPoints(risks, reply), legal_basis: [pick("Hpt. 288. §", "harminc napon belül megküldi az ügyfél részére"), pick("Ptk. 6:103. §", "Fogyasztói szerződésben a tisztességtelen kikötés semmis")] };
    return { ...withVerifiedBasis(demo, all, j), _source: "demo" };
  }
  const out = await callClaude(reviewSystem(j), `${sourcesBlock(sources)}\n\n${pseudo.text}`, reviewSchema);
  return { ...withVerifiedBasis(pseudo.restore(out), sources, j), _source: "ai" };
}

const lawRefs = (r, label = "Jogszabályi alap") =>
  r.legal_basis?.length ? `\n${label}: ${[...new Set(r.legal_basis.map((b) => b.ref))].join(", ")}` : "";

function demoLetter(contractType, risks) {
  const hu = risks
    .map((r, i) => `${i + 1}. A szerződés vonatkozó rendelkezése: „${r.quote}”${lawRefs(r)}\nKérem a feltétel felülvizsgálatát, jogszabálynak megfelelő módosítását és írásbeli indoklását.`)
    .join("\n\n");
  const en = risks
    .map((r, i) => `${i + 1}. ${r.title} (${r.clause_ref})\nContract text: "${r.quote}"${lawRefs(r, 'Legal basis')}\n${r.explanation}\nRequest: ${r.what_to_do || "review of this term and a written explanation."}`)
    .join("\n\n");
  return {
    subject: "Panasz – szerződésszám: {{CONTRACT_NO}}",
    subject_en: "Complaint – contract no. {{CONTRACT_NO}}",
    body: `{{INSTITUTION}} részére\n\nTisztelt Hölgyem/Uram!\n\nAlulírott {{NAME}} ({{ADDRESS}}) panaszt teszek a {{CONTRACT_NO}} számú szerződés alábbi pontjaival kapcsolatban:\n\n${hu}\n\nKérem, hogy panaszomat kivizsgálni, és arra a jogszabályban előírt 30 napos határidőn belül indokolt írásbeli választ adni szíveskedjenek. Amennyiben a válasz nem rendezi a fenti kérdéseket, a Pénzügyi Békéltető Testülethez, illetve a Magyar Nemzeti Bankhoz fordulok.\n\nKelt: {{DATE}}\n\nTisztelettel:\n{{NAME}}`,
    body_en: `To {{INSTITUTION}}\n\nDear Sir or Madam,\n\nI, {{NAME}} ({{ADDRESS}}), hereby file a complaint about the following points of contract no. {{CONTRACT_NO}} (${contractType}):\n\n${en}\n\nPlease investigate my complaint and send a reasoned written reply within the 30-day legal deadline. If the reply does not settle these issues, I will turn to the Financial Arbitration Board (Pénzügyi Békéltető Testület) or the Hungarian National Bank (MNB).\n\nDate: {{DATE}}\n\nYours faithfully,\n{{NAME}}`,
  };
}

// Demo: which complaint points the reply mentions, by keyword (the AI does this properly).
function demoPoints(risks, reply) {
  const r = reply.toLowerCase();
  const KEYS = { cost: /díj|thm/, interest: /kamat/, prepayment: /előtörleszt/, termination: /felmond/, withdrawal: /elállás/, collateral: /munkabér|biztosíték/, unfair_term: /ászf|általános szerződési/ };
  return risks.map((x) => {
    const hit = KEYS[x.category]?.test(r);
    const general = /általános szerződési feltételekben szerepelnek/.test(r);
    return { title: x.title, bank_position: hit ? (general ? "Rejected: says it is in the general terms you accepted." : "Mentioned in the reply.") : "Not mentioned", addressed: hit ? (general ? "partly" : "yes") : "no" };
  });
}

const DEMO_REVIEW = {
  summary: "The lender admits the prepayment fee is too high and will cut it to 1%. It rejects the other points (interest increases, hidden fees, termination after 3 days), saying they are in the general terms (ÁSZF) you signed.",
  outcome: "partial",
  unanswered_points: [
    "Why the monthly contract management fee is not included in the THM (total cost of the loan).",
    "Under what conditions the interest rate can be raised.",
  ],
  recommended_next: "pbt",
  explanation: "The most important disputed points remain, and they are contract questions. That is what the Financial Arbitration Board (PBT) is for: it settles such disputes out of court and closes its procedure within 90 days.",
  next_steps: [
    "Accept the reduced prepayment fee in writing.",
    "Fill in the PBT application and attach the contract, your complaint and the bank's reply.",
    "Do not go to court in the meantime, otherwise the PBT procedure is no longer available.",
  ],
};
