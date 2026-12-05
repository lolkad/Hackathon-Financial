// Dispute analysis: weighs both parties' positions in a dispute case, built on the case's life path
// (disputed clauses, complaint, the bank's reply, deadlines, escalation) and on verified law passages.
// Personal data is aliased before the AI call, as everywhere else.
import Anthropic from "@anthropic-ai/sdk";
import { pseudonymize } from "./pseudonymize.js";
import { demoMode, AnalysisError } from "./analyze.js";
import { getJurisdiction } from "./jurisdictions/index.js";
import { retrieve, sourcesBlock, verifyCitations, loadCorpus, coreSectionIds, chunksFor } from "./rag/index.js";
import { calculateLoan } from "./calc/loan.js";
import { caseTimeline } from "./timeline.js";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
const DAY = 864e5;
const str = { type: "string" };
const strs = { type: "array", items: str };
// How far the law passages back the consumer on a point. Deliberately not a win/lose estimate:
// the app never predicts outcomes (SPEC 4.3, 6.6).
const SUPPORT = ["law_supports_you", "partly", "unclear"];
const support = { type: "string", enum: SUPPORT };
const PATHS = ["send_complaint", "wait", "negotiate", "new_complaint", "pbt", "mnb", "court", "close"];

const schema = {
  type: "object",
  properties: {
    summary: str,
    where_you_stand: str,
    issues: {
      type: "array",
      items: {
        type: "object",
        properties: {
          risk_id: str,
          title: str,
          status: { type: "string", enum: ["conceded", "disputed", "not_answered"] },
          your_argument: str,
          bank_argument: str,
          bank_argument_source: { type: "string", enum: ["stated", "likely"] },
          counter: str,
          support: support,
          evidence: strs,
          legal_basis: {
            type: "array",
            items: { type: "object", properties: { source_id: str, quote: str }, required: ["source_id", "quote"], additionalProperties: false },
          },
        },
        required: ["risk_id", "title", "status", "your_argument", "bank_argument", "bank_argument_source", "counter", "support", "evidence", "legal_basis"],
        additionalProperties: false,
      },
    },
    settlement: str,
    recommended_path: { type: "string", enum: PATHS },
    path_reason: str,
    next_steps: strs,
    watch_out: strs,
  },
  required: ["summary", "where_you_stand", "issues", "settlement", "recommended_path", "path_reason", "next_steps", "watch_out"],
  additionalProperties: false,
};

const system = (j) => `You analyse a dispute between a consumer and their bank or lender in ${j.name}, to help a consumer who cannot afford a lawyer. You get the case's life path (disputed contract clauses, what was sent, the institution's reply if any, deadlines, escalation), facts computed by the app, and numbered law passages. Answer in plain, calm English. You are not a lawyer and this is not legal advice; be honest about weak points, the consumer is better served by realism than by false hope. Never predict the outcome or the chances ("you will win", "likely to succeed", percentages); say what the law passages and the documents show and what is still unclear.
${j.promptNotes}

Rules:
1. One entry in "issues" per disputed clause, in the given order, with its "risk_id".
2. "status": "conceded" if the institution's reply accepted this point, "disputed" if it rejected or contested it, "not_answered" if there is no reply yet or the reply ignored the point.
3. "your_argument": the consumer's strongest argument for this point. "bank_argument": the institution's position. If the reply states it, summarise that and set "bank_argument_source" to "stated"; otherwise give the argument a lender would most likely make and set it to "likely". Never present a likely argument as something the institution said.
4. "counter": how the consumer can answer the institution's argument. "evidence": 1-3 documents or facts the consumer should have ready.
5. "support": "law_supports_you" only when a passage you cite in "legal_basis" directly supports the consumer's reading of this point (or the institution conceded it); "partly" when a passage is relevant but does not settle the point; "unclear" when no passage addresses it or it depends on facts not given. The server turns "law_supports_you" into "unclear" if none of your quotes passes the check.
6. Use the computed figures exactly as given; do not calculate new numbers. When a failed check names a passage and a disputed clause, that issue's "legal_basis" must cite that passage first, and its argument should use that check's figures.
7. "where_you_stand": one or two sentences on the case's current stage and deadlines.
8. "settlement": what the consumer can reasonably ask for (e.g. recalculation, refund of a fee, removing a clause). It is a request to make, not a prediction of the result.
9. "recommended_path": send_complaint (no complaint sent yet), wait (the reply deadline is still running), negotiate (close to agreement), new_complaint (ask again with clarifications), pbt (contract dispute remains: Financial Arbitration Board, out of court), mnb (the institution broke a rule, e.g. missed the deadline or ignored points), court (only if PBT/MNB are exhausted or unsuitable; suggest asking about legal aid), close (solved). "path_reason" says why.
10. "next_steps": 2-4 concrete actions. "watch_out": 1-3 things that could hurt the consumer (e.g. stopping payments, missing deadlines, going to court during a PBT procedure).
11. Aliases like [PERSON_1] stand for personal data; keep them exactly as written.
12. Legal basis: make legal statements ONLY from the passages in <legal_sources>, never from memory. Per issue, list in "legal_basis" the passages you relied on: "source_id" (e.g. "S2") and "quote", a short phrase (8-200 characters) copied exactly from that passage. The server checks every quote against the law text and drops any that do not match.
Deadlines used by the app: ${Object.values(j.deadlines).map((d) => `${d.note} (${d.source})`).join(" ")}
When the case state below gives a "rule-based next step", use that as "recommended_path".`;

// Loan figures from the contract terms, computed by the app (never by the AI).
function loanFacts(t, code) {
  if (!t?.is_loan || !t.principal) return null;
  try {
    const r = calculateLoan({
      principal: t.principal, termMonths: t.term_months, monthlyPayment: t.monthly_payment, nominalRate: t.nominal_rate_pct,
      upfrontFees: t.upfront_fees, monthlyFees: t.monthly_fees, monthlyInsurance: t.monthly_insurance,
      statedThm: t.stated_thm_pct, lateInterestRate: t.late_interest_pct, prepaymentFeePct: t.prepayment_fee_pct,
      rateType: t.rate_type, contractDate: t.contract_date || undefined,
    }, code);
    const L = getJurisdiction(code).lending;
    const law = { thm_cap: L.thmCap, stated_thm: L.thmCap, late_interest: L.lateInterest, prepayment: L.prepayment };
    const failed = r.checks.filter((c) => c.status === "fail")
      .map((c) => ({ id: c.id, title: c.title, detail: c.detail, ref: c.law?.ref, sectionId: law[c.id]?.sectionId }));
    return { ...r.results, failed };
  } catch {
    return null;
  }
}

// Where the case is on its life path, with deadline status computed here.
function caseState(c, j, now = Date.now()) {
  const s = { stage: c.stage || "letter", sent: !!c.sentAt };
  if (c.sentAt) {
    s.daysSinceSent = Math.floor((now - new Date(c.sentAt)) / DAY);
    // The reply deadline runs from receipt; without a delivery date the sending date stands in.
    const start = c.receivedAt || c.sentAt;
    s.replyDeadlineDaysLeft = j.deadlines.bankReplyDays.value - Math.floor((now - new Date(start)) / DAY);
  }
  s.hasReply = (c.reply || "").trim().length >= 20;
  if (c.escalation?.type) {
    s.escalation = c.escalation.type;
    if (c.escalation.at) {
      s.daysSinceFiled = Math.floor((now - new Date(c.escalation.at)) / DAY);
      if (c.escalation.type === "pbt") s.pbtDaysLeft = j.deadlines.arbitrationDays.value - s.daysSinceFiled;
    }
  }
  return s;
}

function describeCase(c, state, facts, byRisk = new Map(), sources = []) {
  const srcOf = (f) => sources.find((x) => x.id === f.sectionId || x.id.startsWith(`${f.sectionId}-p`))?.sourceId;
  const clausesOf = (f) => [...byRisk].filter(([, fs]) => fs.includes(f)).map(([id]) => id).join(", ") || "none";
  const sections = [
    `Contract type: ${c.contractType || "contract"}\nInstitution: ${c.institution || "not given"}`,
    ["Disputed clauses:", ...c.risks.map((r) => `- [${r.id}] ${r.title} (${r.clause_ref}, ${r.category}): "${r.quote}" - ${r.explanation}`)].join("\n"),
    [
      "Case state (computed by the app):",
      `- Stage: ${state.stage}`,
      state.sent
        ? `- Complaint sent ${state.daysSinceSent} day(s) ago; ${state.replyDeadlineDaysLeft >= 0 ? `${state.replyDeadlineDaysLeft} day(s) left of the reply deadline` : `the reply deadline passed ${-state.replyDeadlineDaysLeft} day(s) ago`}.`
        : "- No complaint sent yet.",
      state.escalation && `- Escalation: ${state.escalation}${state.daysSinceFiled != null ? `, filed ${state.daysSinceFiled} day(s) ago` : ", not filed yet"}${state.pbtDaysLeft != null ? `, ${state.pbtDaysLeft} day(s) left of the arbitration deadline` : ""}.`,
      c.outcome && `- Outcome so far: ${c.outcome}`,
      state.next && `- Rule-based next step: ${state.next.path} (${state.next.rule}).`,
    ].filter(Boolean).join("\n"),
    ["Timeline:", ...(c.events || []).map((e) => `- ${String(e.at).slice(0, 10)}: ${e.text}`)].join("\n"),
  ];
  if (facts) {
    sections.push([
      "Loan figures (computed by the app from the contract, in HUF):",
      `- Received ${facts.netReceived}, total repaid ${facts.totalPaid}, total cost ${facts.totalCost}; fees left out of the stated THM ${facts.hiddenFees}.`,
      `- Real THM ${facts.realThmPct}% vs legal cap ${facts.capPct}%; paid above what a loan at the cap would cost: ${facts.overpayVsCap}.`,
      ...facts.failed.map((f) => `- Check failed: ${f.title}. ${f.detail} Law: ${f.ref}${srcOf(f) ? `, passage ${srcOf(f)}` : ""}. Disputed clause(s): ${clausesOf(f)}.`),
    ].join("\n"));
  }
  if (c.letter?.body_en) sections.push(`Complaint sent (English version):\n${c.letter.body_en.slice(0, 4000)}`);
  sections.push(state.hasReply ? `The institution's reply:\n<reply>\n${c.reply.slice(0, 6000)}\n</reply>` : "The institution has not replied (or the reply was not entered).");
  if (c.review?.summary) sections.push(`Earlier review of the reply: ${c.review.summary}`);
  if (c.userNote) sections.push(`The consumer's own account:\n${c.userNote.slice(0, 3000)}`);
  return sections.join("\n\n");
}

// Which disputed clause a failed calculator check is about.
const CHECK_MATCH = {
  thm_cap: (r) => r.category === "cost" || /THM|hiteldíj/i.test(`${r.title} ${r.quote}`),
  stated_thm: (r) => r.category === "cost" || /THM|hiteldíj/i.test(`${r.title} ${r.quote}`),
  late_interest: (r) => /késedelmi|late/i.test(`${r.title} ${r.quote}`),
  prepayment: (r) => r.category === "prepayment" || /előtörleszt|prepay/i.test(`${r.title} ${r.quote}`),
};
const CHECK_WORDS = { thm_cap: ["alapkamat"], stated_thm: ["alapkamat", "hiteldíj"], late_interest: ["késedelmi kamat", "késedelmi"], prepayment: ["százalék", "előtörlesztési díj", "előtörleszt"] };

// Clause id -> failed checks that concern it (each with the law section the calculator relies on).
function checksByRisk(risks, facts) {
  const out = new Map();
  for (const f of facts?.failed || []) {
    for (const r of risks) if (CHECK_MATCH[f.id]?.(r)) out.set(r.id, [...(out.get(r.id) || []), f]);
  }
  return out;
}

// A verbatim phrase from the passage, preferring the sentence that holds the keyword.
function quoteFrom(text, words = []) {
  const t = text.replace(/\s+/g, " ");
  // Split on sentence ends, but not after section numbers like "17/A." or "(1)".
  const sentences = t.split(/(?<=[a-záéíóöőúüű][.;:])\s+/).map((x) => x.replace(/^(\d+\/?[A-Z]?\.\s*)?(§\s*)?(\(\d+\)\s*)?/, "").trim());
  let word;
  let q;
  for (const w of words) {
    q = sentences.find((x) => x.toLowerCase().includes(w));
    if (q) { word = w; break; }
  }
  q = q || sentences.find((x) => x.length > 30) || t;
  if (q.length > 190) {
    const i = word ? Math.max(0, q.toLowerCase().indexOf(word) - 60) : 0;
    q = q.slice(q.lastIndexOf(" ", i) + 1);
    q = q.slice(0, q.lastIndexOf(" ", 180));
  }
  return q.trim();
}

// Sources: the sections behind failed calculator checks are always included (and listed first),
// then the best matches from retrieval.
function sourcesFor(j, c, pinnedIds = []) {
  const pinned = [...new Set(pinnedIds)].flatMap((id) => chunksFor(j.code, id));
  const pinnedSet = new Set(pinned.map((ch) => ch.id));
  const queries = [
    ...c.risks.map((r) => `${r.quote} ${r.title} ${j.topicQueries[r.category] || ""}`),
    j.topicQueries.complaint,
    "békéltető testület eljárás fogyasztó kérelem",
    (c.reply || "").slice(0, 2000),
  ];
  const core = coreSectionIds(j, { topics: c.risks.map((r) => r.category) });
  const found = retrieve(j.code, queries, { perQuery: 3, limit: 14, pin: core, maxPinned: 6 }).filter((ch) => !pinnedSet.has(ch.id));
  return [...pinned, ...found].slice(0, Math.max(14, pinned.length + 6)).map((ch, i) => ({ ...ch, sourceId: `S${i + 1}` }));
}

// Safety net: an issue whose clause failed a calculator check always carries that law section,
// quoted verbatim by the server, first in its list.
function ensureCapBasis(issues, byRisk, sources) {
  return issues.map((i) => {
    const checks = byRisk.get(i.risk_id) || [];
    const extra = [];
    for (const f of checks) {
      const src = sources.find((s) => s.id === f.sectionId || s.id.startsWith(`${f.sectionId}-p`));
      if (!src) continue;
      const already = [...extra, ...i.legal_basis].some((b) => b.source_id === src.sourceId);
      if (!already) extra.push({ source_id: src.sourceId, quote: quoteFrom(src.text, CHECK_WORDS[f.id]) });
    }
    return { ...i, legal_basis: [...extra, ...i.legal_basis] };
  });
}

async function callClaude(sys, userText) {
  const client = new Anthropic();
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 12000,
    system: [{ type: "text", text: sys, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: userText }],
    output_config: { effort: "medium", format: { type: "json_schema", schema } },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });
  if (response.stop_reason === "refusal") throw new AnalysisError("The AI declined to process this.", 502);
  if (response.stop_reason === "max_tokens") throw new AnalysisError("The analysis was cut off. Try with fewer disputed clauses.", 502);
  const block = response.content.find((b) => b.type === "text");
  if (!block) throw new AnalysisError("Empty AI response.", 502);
  return JSON.parse(block.text);
}

function verifyIssues(out, sources, j) {
  let rejected = 0;
  const kind = loadCorpus(j.code).kind;
  const issues = out.issues.map((i) => {
    const v = verifyCitations(i.legal_basis, sources, kind);
    rejected += v.rejected;
    // "The law supports you" needs a verified quote (or the institution's concession) behind it.
    const unsupported = i.support === "law_supports_you" && !v.verified.length && i.status !== "conceded";
    return { ...i, legal_basis: v.verified, support: unsupported ? "unclear" : i.support, ...(unsupported && { support_note: "No law quote passed the word-for-word check for this point." }) };
  });
  const count = (f) => issues.filter(f).length;
  // Counts instead of an overall verdict.
  const overview = {
    law_supports_you: count((i) => i.support === "law_supports_you"), partly: count((i) => i.support === "partly"), unclear: count((i) => i.support === "unclear"),
    conceded: count((i) => i.status === "conceded"), disputed: count((i) => i.status === "disputed"), not_answered: count((i) => i.status === "not_answered"),
  };
  return { ...out, issues, overview, _citations: { rejected } };
}

export async function analyzeDispute({ case: c, country } = {}) {
  if (!c || !Array.isArray(c.risks) || !c.risks.length) throw new AnalysisError("This dispute has no disputed clauses to analyse.", 422);
  const j = getJurisdiction(country || c.country);
  const state = caseState(c, j);
  const timeline = caseTimeline(c, j);
  state.next = timeline.next;
  const facts = loanFacts(c.loanTerms, j.code);
  const byRisk = checksByRisk(c.risks, facts);
  const pinnedIds = (facts?.failed || []).map((f) => f.sectionId).filter(Boolean);
  const figures = facts && { realThmPct: facts.realThmPct, capPct: facts.capPct, overpayVsCap: facts.overpayVsCap, hiddenFees: facts.hiddenFees, failed: facts.failed };

  if (demoMode()) {
    const all = loadCorpus(j.code).chunks.map((ch, i) => ({ sourceId: `D${i}`, ...ch }));
    const demo = demoAnalysis(c, state, all, facts);
    return withRules({ ...verifyIssues({ ...demo, issues: ensureCapBasis(demo.issues, byRisk, all) }, all, j), state, figures, timeline, _source: "demo" });
  }
  const sources = sourcesFor(j, c, pinnedIds);
  const pseudo = pseudonymize(describeCase(c, state, facts, byRisk, sources), j.pii, [c.details?.name].filter(Boolean));
  const out = pseudo.restore(await callClaude(system(j), `${sourcesBlock(sources)}\n\nAnalyse this dispute.\n\n${pseudo.text}`));
  return withRules({ ...verifyIssues({ ...out, issues: ensureCapBasis(out.issues, byRisk, sources) }, sources, j), state, figures, timeline, privacy: { replaced: pseudo.summary }, _source: "ai" });
}

// Where plain rules decide the next step (no complaint yet, deadline running, no answer in time),
// they win over the AI's choice.
function withRules(a) {
  const next = a.timeline.next;
  if (!next || next.path === a.recommended_path) return { ...a, path_source: next ? "rule" : "ai" };
  return { ...a, recommended_path: next.path, path_reason: next.reason, path_source: "rule" };
}

// ---- Demo answer (no API key or DEMO_MODE=1): built from the case itself, so it follows the life path.
const LIKELY = {
  cost: ["The fees are in the signed contract and the THM was calculated as the regulation requires.", "Every mandatory fee belongs in the THM. With them the real THM is above the legal cap, so the excess cost is not owed."],
  interest: ["The contract and the general terms allow the lender to change the interest rate; changes are announced in advance.", "A rate change needs conditions spelled out in the contract. A clause allowing a raise 'at any time, without reason' is not that, and an unfair term in a consumer contract is void."],
  prepayment: ["The prepayment fee is in the contract you signed.", "The law caps the prepayment fee regardless of the contract; a higher fee cannot be charged."],
  termination: ["The contract allows termination after a payment delay.", "Termination after a 3-day delay without a written warning and a chance to pay is out of proportion and goes against the rules for consumer loans."],
  late_interest: ["Late interest is set in the contract.", "Late interest above the legal cap cannot be charged, whatever the contract says."],
  withdrawal: ["The withdrawal period is set in the contract.", "The consumer's right to withdraw from a credit agreement is set by law and the contract cannot shorten it."],
  collateral: ["The security was agreed to protect the loan.", "Security must be proportionate and clearly agreed; ask the lender to justify it."],
  unfair_term: ["The general terms (ÁSZF) were accepted by signing the contract.", "Terms that were not made available and specifically brought to your attention do not become part of the contract, and unfair ones are void."],
  other: ["The clause is part of the contract you signed.", "Signing does not make a term valid if it breaks consumer protection rules."],
};
const keyOf = (r) => (/késedelmi|late/i.test(`${r.title} ${r.quote}`) ? "late_interest" : r.category in LIKELY ? r.category : "other");

const MENTION = { cost: /díj|fee|thm/, interest: /kamat(?!m)|kamatmód|interest/, prepayment: /előtörleszt|prepay/, termination: /felmond|terminat/, late_interest: /késedelmi|late/, withdrawal: /elállás|withdraw/, collateral: /biztosíték|munkabér|wage/, unfair_term: /ászf|általános szerződési/, other: /$^/ };

function demoAnalysis(c, state, all, facts) {
  const pick = (b) => ({ source_id: all.find((ch) => ch.ref === b.ref && ch.text.includes(b.quote))?.sourceId || all.find((ch) => ch.ref === b.ref)?.sourceId, quote: b.quote });
  const reply = state.hasReply ? c.reply.toLowerCase() : "";
  const issues = c.risks.map((r) => {
    const k = keyOf(r);
    const mentioned = MENTION[k].test(reply);
    const conceded = k === "prepayment" && mentioned && /módosít|reduce|1 ?%/.test(reply);
    const status = !mentioned ? "not_answered" : conceded ? "conceded" : "disputed";
    const stated = mentioned && !conceded && /ászf|általános szerződési|general terms/.test(reply);
    const capBreach = k === "cost" && facts?.failed.some((f) => /THM/.test(f.title));
    const hasLaw = r.legal_basis?.length > 0;
    return {
      risk_id: r.id,
      title: r.title,
      status,
      your_argument: capBreach ? `${r.explanation} With every mandatory fee the real THM is ${facts.realThmPct}%, above the ${facts.capPct}% legal cap.` : r.explanation,
      bank_argument: conceded ? "The lender accepted this point in its reply." : stated ? "In its reply the lender says the term is in the general terms (ÁSZF) you accepted by signing." : LIKELY[k][0],
      bank_argument_source: conceded || stated ? "stated" : "likely",
      counter: conceded ? "Accept it in writing and check the next statement shows the corrected amount." : LIKELY[k][1],
      support: conceded || capBreach || (hasLaw && ["cost", "prepayment", "late_interest", "withdrawal"].includes(k)) ? "law_supports_you" : hasLaw ? "partly" : "unclear",
      evidence: ["The signed contract and the general terms (ÁSZF)", ...(state.sent ? ["Your complaint and proof of sending"] : []), ...(state.hasReply ? ["The lender's written reply"] : [])],
      legal_basis: (r.legal_basis || []).map(pick).filter((b) => b.source_id),
    };
  });
  const backed = issues.filter((i) => i.support === "law_supports_you").length;
  const path = c.stage === "closed" ? "close"
    : !state.sent ? "send_complaint"
    : !state.hasReply && state.replyDeadlineDaysLeft >= 0 ? "wait"
    : !state.hasReply ? "mnb"
    : c.review?.recommended_next === "mnb" ? "mnb" : "pbt";
  const REASON = {
    close: "The case is closed.",
    send_complaint: "Hungarian rules require a written complaint to the lender first. Send it before anything else.",
    wait: `The lender still has ${state.replyDeadlineDaysLeft} day(s) to reply. Keep paying and wait.`,
    mnb: "The lender did not reply within the legal deadline. That is a rule breach the MNB handles.",
    pbt: "The main points are still disputed and they are contract questions. The Financial Arbitration Board settles contract disputes out of court and closes its procedure within 90 days (MNB tv. 112. §).",
  };
  return {
    summary: `${issues.length} disputed point(s): on ${backed} of them a law passage supports your reading${issues.some((i) => i.status === "conceded") ? ", and the lender has already given way on one" : ""}. Points backed by a legal cap are the clearest, because a contract cannot override a cap. This is not a prediction of how the case ends.`,
    where_you_stand: !state.sent ? "You have not sent the complaint yet." : !state.hasReply ? (state.replyDeadlineDaysLeft >= 0 ? `Complaint sent ${state.daysSinceSent} day(s) ago; the lender has ${state.replyDeadlineDaysLeft} day(s) left to reply.` : `The reply deadline passed ${-state.replyDeadlineDaysLeft} day(s) ago without an answer.`) : "The lender has replied; some points remain open.",
    issues,
    settlement: "Ask the lender to recalculate the loan without the charges above the legal caps, refund or credit what was overpaid, and remove or rewrite the disputed clauses.",
    recommended_path: path,
    path_reason: REASON[path],
    next_steps: {
      close: ["Keep all documents for at least five years."],
      send_complaint: ["Write and send the complaint letter from step 1.", "Send it by registered mail or email and keep the proof.", "Keep paying the instalments while the complaint runs."],
      wait: ["Keep paying the instalments.", "Note the reply deadline in your calendar.", "Collect your statements showing the fees charged."],
      mnb: ["File a consumer protection request with the MNB, attaching the complaint and proof of sending.", "If the contract dispute itself stays open, you can also turn to the PBT."],
      pbt: ["Accept in writing any point the lender gave way on.", "File the PBT application with the contract, your complaint and the lender's reply.", "Keep paying the instalments while the procedure runs."],
    }[path],
    watch_out: ["Do not stop paying: a missed instalment can give the lender a reason to terminate.", "If a court case about the same claim is pending, the PBT ends its procedure (MNB tv. 107. §, 112. §)."],
  };
}
