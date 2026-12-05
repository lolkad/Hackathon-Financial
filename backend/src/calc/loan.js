// Loan cost calculator: plain arithmetic, no AI. Computes the real THM (APR) from the
// money the borrower actually receives and pays, and checks it against the country's legal caps.
import { getJurisdiction } from "../jurisdictions/index.js";
import { loadCorpus } from "../rag/index.js";

const num = (v) => (v === "" || v === null || v === undefined ? 0 : Number(v));
const round = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

// Annual effective rate X with  sum_t CF_t / (1+X)^(t/12) = amount received  (EU APR formula, monthly payments).
export function apr(received, payments) {
  const pv = (x) => payments.reduce((s, p, i) => s + p / Math.pow(1 + x, (i + 1) / 12), 0);
  if (received <= 0 || payments.length === 0) return null;
  let lo = -0.99, hi = 50; // -99% .. 5000%
  if (pv(hi) > received || pv(lo) < received) return null;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (pv(mid) > received) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// Monthly annuity payment for an amount, an annual effective rate and a term.
export function annuity(amount, annualEffective, months) {
  const r = Math.pow(1 + annualEffective, 1 / 12) - 1;
  return r === 0 ? amount / months : (amount * r) / (1 - Math.pow(1 + r, -months));
}

// Annuity at a NOMINAL annual rate (how banks usually quote the "ügyleti kamat").
const annuityNominal = (amount, nominalPct, months) => {
  const r = nominalPct / 100 / 12;
  return r === 0 ? amount / months : (amount * r) / (1 - Math.pow(1 + r, -months));
};

function lawSection(code, id) {
  const c = loadCorpus(code).chunks.find((x) => x.id === id || x.id.startsWith(`${id}-p`));
  return c ? { ref: c.ref, text: c.text, url: c.url, kind: c.kind || "seed" } : null;
}

const norm = (t) => t.replace(/\s+/g, " ").trim().toLowerCase();
// True if the quote is word for word in the corpus section (legal numbers must name a source that says so).
function quoteIn(code, sectionId, quote) {
  if (!quote) return false;
  return loadCorpus(code).chunks.some((c) => (c.id === sectionId || c.id.startsWith(`${sectionId}-p`)) && norm(c.text).includes(norm(quote)));
}

// Base rate for the THM cap on a given day: the rate valid on the first day of the month before
// that day's calendar half-year applies to the whole half-year (Fhtv. 17/A. § (4) in Hungary).
export function capBaseRate(L, date = new Date()) {
  const d = new Date(date);
  const y = d.getUTCFullYear();
  const firstHalf = d.getUTCMonth() < 6;
  const refDay = firstHalf ? `${y - 1}-12-01` : `${y}-06-01`;
  const period = firstHalf ? `${y}-01-01 to ${y}-06-30` : `${y}-07-01 to ${y}-12-31`;
  const history = L.baseRateHistory || [];
  const entry = history.filter((r) => r.effectiveFrom <= refDay).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
  // Days before the first entry are unknown: the history only goes back as far as someone checked it.
  return entry ? { ...entry, refDay, period } : { value: null, refDay, period };
}

export function calculateLoan(input = {}, country) {
  const j = getJurisdiction(country);
  const L = j.lending;
  const principal = num(input.principal);
  const months = Math.round(num(input.termMonths));
  const payment = num(input.monthlyPayment);
  const upfront = num(input.upfrontFees);
  const extraMonthly = num(input.monthlyFees) + num(input.monthlyInsurance);
  const errors = [];
  if (principal <= 0) errors.push("Enter the loan amount.");
  if (months <= 0 || months > 600) errors.push("Enter the term in months (1–600).");
  if (payment <= 0 && num(input.nominalRate) <= 0) errors.push("Enter the monthly instalment or the interest rate.");
  if (errors.length) throw Object.assign(new Error(errors.join(" ")), { status: 422 });

  const monthly = payment > 0 ? payment : annuityNominal(principal, num(input.nominalRate), months);
  const received = principal - (input.upfrontDeducted === false ? 0 : upfront);
  const upfrontPaidSeparately = input.upfrontDeducted === false ? upfront : 0;
  const netReceived = received - upfrontPaidSeparately;

  const realThm = apr(netReceived, Array(months).fill(monthly + extraMonthly));
  const contractOnlyThm = apr(netReceived, Array(months).fill(monthly));
  const totalPaid = (monthly + extraMonthly) * months + upfrontPaidSeparately;
  const totalCost = totalPaid - (netReceived + upfrontPaidSeparately);
  const hiddenFees = extraMonthly * months;

  // Which half-year's cap applies: the contract date if given (the cap binds when the loan is granted), else today.
  const capDate = input.contractDate && !Number.isNaN(Date.parse(input.contractDate)) ? input.contractDate : new Date().toISOString().slice(0, 10);
  const base = capBaseRate(L, capDate);
  if (base.value === null) {
    throw Object.assign(new Error(`The app has no central bank base rate for ${base.period} (rate valid on ${base.refDay}). The THM cap cannot be checked for this date yet.`), { status: 422 });
  }
  const capPct = round(base.value + L.thmCap.spreadPoints, 2);
  const capBasis = {
    date: capDate, assumed: !input.contractDate, period: base.period, baseRate: base.value, baseRateDay: base.refDay,
    source: base.source, url: base.url, rule: L.baseRateRule?.ref,
    ruleVerified: !!L.baseRateRule && quoteIn(j.code, L.baseRateRule.sectionId, L.baseRateRule.quote),
    text: `Cap for ${base.period}: base rate ${base.value}% (valid on ${base.refDay}) + ${L.thmCap.spreadPoints} points = ${round(base.value + L.thmCap.spreadPoints, 2)}%.${input.contractDate ? "" : " Counted for today; enter the contract date for the cap that applied when the loan was granted."}`,
  };
  const statedThm = num(input.statedThm) || null;
  const overCap = realThm !== null && realThm * 100 > capPct;

  // The same money borrowed at exactly the legal maximum THM, for comparison.
  const atCapMonthly = annuity(netReceived, capPct / 100, months);
  const atCapTotal = atCapMonthly * months;
  const overpayVsCap = overCap ? totalPaid - atCapTotal : 0;

  const nominal = num(input.nominalRate);
  const lateCap = nominal ? Math.min(L.lateInterest.multiplier * nominal + L.lateInterest.plusPoints, capPct) : null;
  const late = num(input.lateInterestRate) || null;
  const prepay = num(input.prepaymentFeePct) || null;

  const checks = [
    {
      id: "thm_cap",
      title: "THM (total annual cost) vs. the legal cap",
      status: realThm === null ? "unknown" : overCap ? "fail" : "pass",
      detail: realThm === null
        ? "Could not compute the THM from these numbers."
        : `Real THM ${round(realThm * 100, 1)}% vs. cap ${capPct}% (base rate ${base.value}% valid on ${base.refDay} + ${L.thmCap.spreadPoints} points).`,
      law: { ref: L.thmCap.ref, note: L.thmCap.note, section: lawSection(j.code, L.thmCap.sectionId), verified: quoteIn(j.code, L.thmCap.sectionId, L.thmCap.quote) },
      extra: { source: base.source, url: base.url, rule: L.baseRateRule?.ref },
    },
  ];
  if (statedThm !== null && realThm !== null) {
    const gap = realThm * 100 - statedThm;
    checks.push({
      id: "stated_thm",
      title: "THM stated in the contract vs. the real one",
      status: gap > 0.5 ? "fail" : "pass",
      detail: gap > 0.5
        ? `The contract says ${statedThm}%, but with every mandatory fee it is ${round(realThm * 100, 1)}%. ${hiddenFees ? "Fees left out of the THM make it look cheaper." : ""}`
        : `The stated ${statedThm}% matches the real cost (${round(realThm * 100, 1)}%).`,
      law: { ref: L.thmCap.ref, note: "The THM must include every mandatory cost of the loan.", section: null },
    });
  }
  if (late !== null && lateCap !== null) {
    checks.push({
      id: "late_interest",
      title: "Late-payment interest vs. the legal cap",
      status: late > lateCap + 0.01 ? "fail" : "pass",
      detail: `Contract: ${late}% a year. Cap: ${round(lateCap, 2)}% (${L.lateInterest.multiplier} × ${nominal}% + ${L.lateInterest.plusPoints} points, at most ${capPct}%).`,
      law: { ref: L.lateInterest.ref, note: L.lateInterest.note, section: lawSection(j.code, L.lateInterest.sectionId), verified: quoteIn(j.code, L.lateInterest.sectionId, L.lateInterest.quote) },
    });
  }
  if (prepay !== null) {
    const P = L.prepayment;
    const rateType = ["fixed", "variable"].includes(input.rateType) ? input.rateType : "unknown";
    const example = (P.freeUpTo || 0) * 2 || 1000000; // above the fee-free amount, so the cap matters
    const fmt = (n) => Math.round(n).toLocaleString("en");
    const free = P.freeUpTo ? ` Nothing may be charged for prepayments up to ${fmt(P.freeUpTo)} ${L.currency} once in 12 months.` : "";
    // With a variable rate the law gives the lender no prepayment cost at all (it applies only to fixed-rate periods).
    const variable = rateType === "variable";
    checks.push({
      id: "prepayment",
      title: "Prepayment fee vs. the legal cap",
      status: variable ? "fail" : prepay > P.maxPct + 1e-9 ? "fail" : "pass",
      detail: variable
        ? `Contract: ${prepay}% of the prepaid amount, but the interest rate is variable. The law lets the lender charge prepayment costs only for periods when the rate is fixed, so this fee appears not to be allowed. Ask the lender to explain.${free}`
        : `Contract: ${prepay}% of the prepaid amount. Cap: ${P.maxPct}% (${P.maxPctLastYear}% if at most a year is left)${rateType === "unknown" ? ", and only while the rate is fixed" : ""}. On a ${fmt(example)} ${L.currency} prepayment that is ${fmt(example * prepay / 100)} instead of at most ${fmt(example * P.maxPct / 100)}.${free}`,
      law: {
        ref: P.ref, note: P.note, section: lawSection(j.code, P.sectionId),
        verified: [P.quote, P.onlyFixedQuote, P.freeQuote].filter(Boolean).every((q) => quoteIn(j.code, P.sectionId, q)),
      },
    });
  }

  return {
    country: j.code,
    currency: L.currency,
    capBasis,
    inputs: { contractDate: input.contractDate || null, rateType: input.rateType || null, principal, termMonths: months, monthlyPayment: round(monthly, 0), upfrontFees: upfront, monthlyExtraFees: extraMonthly, nominalRate: nominal || null, statedThm, lateInterestRate: late, prepaymentFeePct: prepay },
    results: {
      netReceived: round(netReceived, 0),
      monthlyOutgoing: round(monthly + extraMonthly, 0),
      totalPaid: round(totalPaid, 0),
      totalCost: round(totalCost, 0),
      costPerBorrowed: round(totalPaid / netReceived, 2),
      hiddenFees: round(hiddenFees, 0),
      realThmPct: realThm === null ? null : round(realThm * 100, 2),
      contractOnlyThmPct: contractOnlyThm === null ? null : round(contractOnlyThm * 100, 2),
      capPct,
      atCapTotalPaid: round(atCapTotal, 0),
      overpayVsCap: round(overpayVsCap, 0),
    },
    checks,
    // The base rate the cap was computed with (not necessarily the latest decision).
    baseRate: { value: base.value, source: base.source, url: base.url, asOf: base.refDay, period: base.period },
  };
}
