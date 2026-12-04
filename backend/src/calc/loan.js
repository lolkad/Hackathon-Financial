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

  const capPct = L.baseRate.value + L.thmCap.spreadPoints;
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
        : `Real THM ${round(realThm * 100, 1)}% vs. cap ${capPct}% (base rate ${L.baseRate.value}% + ${L.thmCap.spreadPoints} points).`,
      law: { ref: L.thmCap.ref, note: L.thmCap.note, section: lawSection(j.code, L.thmCap.sectionId) },
      extra: { source: L.baseRate.source, url: L.baseRate.url },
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
      law: { ref: L.lateInterest.ref, note: L.lateInterest.note, section: lawSection(j.code, L.lateInterest.sectionId) },
    });
  }
  if (prepay !== null) {
    checks.push({
      id: "prepayment",
      title: "Prepayment fee vs. the legal cap",
      status: prepay > L.prepayment.maxPct + 1e-9 ? "fail" : "pass",
      detail: `Contract: ${prepay}% of the prepaid amount. Cap: ${L.prepayment.maxPct}% (${L.prepayment.maxPctLastYear}% in the last year). On a 500,000 ${L.currency} prepayment that is ${Math.round(5000 * prepay).toLocaleString("en")} instead of at most ${Math.round(5000 * L.prepayment.maxPct).toLocaleString("en")}.`,
      law: { ref: L.prepayment.ref, note: L.prepayment.note, section: lawSection(j.code, L.prepayment.sectionId) },
    });
  }

  return {
    country: j.code,
    currency: L.currency,
    inputs: { principal, termMonths: months, monthlyPayment: round(monthly, 0), upfrontFees: upfront, monthlyExtraFees: extraMonthly, nominalRate: nominal || null, statedThm, lateInterestRate: late, prepaymentFeePct: prepay },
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
    baseRate: L.baseRate,
  };
}
