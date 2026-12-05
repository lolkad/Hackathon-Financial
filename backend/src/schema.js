// Response format for the analysis, in the strict form structured outputs need
// (every object closed, every field required).
const str = { type: "string" };
const obj = (properties) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

export const SEVERITIES = ["high", "medium", "low"];

export const analysisSchema = obj({
  contract_type: str,
  summary: str,
  overall_risk: { type: "string", enum: SEVERITIES },
  key_numbers: { type: "array", items: obj({ label: str, value: str, note: str }) },
  risks: {
    type: "array",
    items: obj({
      id: str,
      severity: { type: "string", enum: SEVERITIES },
      category: {
        type: "string",
        enum: ["cost", "interest", "termination", "withdrawal", "prepayment", "collateral", "unfair_term", "other"],
      },
      title: str,
      clause_ref: str,
      quote: str,
      explanation: str,
      // Citations of the retrieved law passages; checked word-for-word by the server.
      legal_basis: { type: "array", items: obj({ source_id: str, quote: str }) },
      what_to_do: str,
    }),
  },
  // Numbers for the loan cost calculator, as written in the contract; 0 when not stated.
  loan_terms: obj({
    is_loan: { type: "boolean" },
    principal: { type: "number" },
    term_months: { type: "number" },
    monthly_payment: { type: "number" },
    upfront_fees: { type: "number" },
    monthly_fees: { type: "number" },
    monthly_insurance: { type: "number" },
    nominal_rate_pct: { type: "number" },
    stated_thm_pct: { type: "number" },
    late_interest_pct: { type: "number" },
    prepayment_fee_pct: { type: "number" },
    rate_type: { type: "string", enum: ["fixed", "variable", "unknown"] },
    contract_date: str,
  }),
  questions_before_signing: { type: "array", items: str },
  where_to_get_help: { type: "array", items: obj({ name: str, url: str }) },
  disclaimer: str,
});
