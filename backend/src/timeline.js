// A dispute case's timeline: what happened, which legal deadlines run, and the next step where plain
// rules decide it. Pure date maths over the case the browser sends; no AI, nothing stored.
// Every deadline names its legal source (verified against the corpus) and the assumption behind its date.
import { legalFacts } from "./legalFacts.js";

const DAY = 864e5;
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const addDays = (d, n) => new Date(new Date(d).getTime() + n * DAY);
const addMonths = (d, n) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; };
const valid = (d) => d && !Number.isNaN(new Date(d).getTime());
const hasReply = (c) => (c.reply || "").trim().length >= 20;

// Next step when the rules alone decide it. Returns null when it depends on what the reply says
// (then the reply review / dispute analysis chooses). Kept as a table so it can be shown and tested.
export const NEXT_STEP_RULES = [
  { when: "The case is closed", path: "close", test: (c) => c.stage === "closed" },
  { when: "No complaint sent yet", path: "send_complaint", test: (c) => !valid(c.sentAt) },
  { when: "Escalated and filed: the forum's deadline is running", path: "wait", test: (c, t) => !!c.escalation?.at && t.forumDaysLeft != null && t.forumDaysLeft >= 0 },
  { when: "No reply yet and the reply deadline is still running", path: "wait", test: (c, t) => !hasReply(c) && t.replyDaysLeft >= 0 },
  { when: "No reply and the reply deadline has passed: the MNB handles unanswered complaints", path: "mnb", test: (c, t) => !hasReply(c) && t.replyDaysLeft < 0 },
];

const REASONS = {
  close: "The case is closed.",
  send_complaint: "You have to complain to the institution in writing first; the arbitration board and the MNB both expect that.",
  wait: "A deadline is still running. Keep paying the instalments and wait for the answer.",
  mnb: "The institution did not answer within the legal deadline. You can ask the MNB to act, attaching your complaint and proof of sending.",
};

export function caseTimeline(c = {}, j, now = Date.now()) {
  const { deadlines: D } = legalFacts(j);
  const items = [];
  const assumptions = [];
  const t = {};

  for (const e of c.events || []) if (valid(e.at)) items.push({ date: iso(e.at), kind: "event", label: e.text, status: "done" });

  // 1. The institution's reply deadline runs from when it received the complaint.
  if (valid(c.sentAt)) {
    const known = valid(c.receivedAt);
    const start = known ? c.receivedAt : c.sentAt;
    const due = addDays(start, D.bankReplyDays.value);
    t.replyDaysLeft = Math.ceil((due - now) / DAY);
    const replied = hasReply(c);
    items.push({
      date: iso(due), kind: "deadline", label: "The institution must answer your complaint in writing",
      status: replied ? "done" : t.replyDaysLeft < 0 ? "overdue" : "running",
      daysLeft: replied ? null : t.replyDaysLeft,
      basis: known
        ? `${D.bankReplyDays.value} days from ${iso(c.receivedAt)}, the day the institution received your complaint.`
        : `${D.bankReplyDays.value} days counted from the day you sent it (${iso(c.sentAt)}). The deadline runs from the day the institution received it, so if it arrived later, this date moves later too.`,
      fact: D.bankReplyDays,
    });
    if (!known) assumptions.push("The reply deadline assumes the institution received your complaint on the day you sent it. Enter the delivery date (e.g. from the return receipt) for an exact date.");
  }

  // 2. Escalation deadlines, from the day it was filed.
  const esc = c.escalation;
  if (esc?.type && valid(esc.at)) {
    const fact = esc.type === "pbt" ? D.arbitrationDays : D.mnbProcedureMonths;
    const due = esc.type === "pbt" ? addDays(esc.at, fact.value) : addMonths(esc.at, fact.value);
    t.forumDaysLeft = Math.ceil((due - now) / DAY);
    const closed = c.stage === "closed";
    items.push({
      date: iso(due), kind: "deadline",
      label: esc.type === "pbt" ? "The Financial Arbitration Board should close the procedure" : "The MNB's deadline for deciding",
      status: closed ? "done" : t.forumDaysLeft < 0 ? "overdue" : "running",
      daysLeft: closed ? null : t.forumDaysLeft,
      basis: esc.type === "pbt"
        ? `${fact.value} days from ${iso(esc.at)}, the day you filed. The procedure starts when the Board receives the application, and the chair may extend it by up to ${fact.extendDays} days, so it can end later.`
        : `${fact.value} months from ${iso(esc.at)}, the day you filed. It counts from when the MNB received the request, and the clock stops while you are asked to supply missing documents.`,
      fact,
    });
  }

  items.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === "event" ? -1 : 1));
  const rule = NEXT_STEP_RULES.find((r) => r.test(c, t));
  const next = rule ? { path: rule.path, reason: REASONS[rule.path], rule: rule.when } : null;
  return { stage: c.stage || "letter", items, next, replyDaysLeft: t.replyDaysLeft ?? null, forumDaysLeft: t.forumDaysLeft ?? null, assumptions };
}
