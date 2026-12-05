import { useEffect, useState } from 'react'
import { loanCalc } from '../api.js'

const FIELDS = [
  { key: 'principal', label: 'Loan amount', unit: 'Ft', required: true },
  { key: 'termMonths', label: 'Term', unit: 'months', required: true },
  { key: 'monthlyPayment', label: 'Monthly instalment', unit: 'Ft', hint: 'Leave empty to compute it from the interest rate.' },
  { key: 'nominalRate', label: 'Interest rate (ügyleti kamat)', unit: '% / year' },
  { key: 'upfrontFees', label: 'One-off fees at the start', unit: 'Ft', hint: 'e.g. disbursement fee, deducted from the amount you get' },
  { key: 'monthlyFees', label: 'Extra monthly fees', unit: 'Ft', hint: 'e.g. contract management or account fee' },
  { key: 'monthlyInsurance', label: 'Mandatory insurance', unit: 'Ft / month' },
  { key: 'statedThm', label: 'THM stated in the contract', unit: '%' },
  { key: 'lateInterestRate', label: 'Late-payment interest', unit: '% / year' },
  { key: 'prepaymentFeePct', label: 'Prepayment fee', unit: '% of amount' },
]

const ft = (n) => (n === null || n === undefined ? '–' : `${Math.round(n).toLocaleString('en').replace(/,/g, ' ')} Ft`)
const STATUS = { fail: 'Breaks the limit', pass: 'Within the limit', unknown: 'Could not check' }

// From the analysis' loan_terms (snake_case, 0 = not stated) to the form.
export function termsToForm(t) {
  if (!t) return {}
  const v = (x) => (x ? String(x) : '')
  return {
    principal: v(t.principal), termMonths: v(t.term_months), monthlyPayment: v(t.monthly_payment),
    nominalRate: v(t.nominal_rate_pct), upfrontFees: v(t.upfront_fees), monthlyFees: v(t.monthly_fees),
    monthlyInsurance: v(t.monthly_insurance), statedThm: v(t.stated_thm_pct),
    lateInterestRate: v(t.late_interest_pct), prepaymentFeePct: v(t.prepayment_fee_pct),
    contractDate: t.contract_date || '', rateType: ['fixed', 'variable'].includes(t.rate_type) ? t.rate_type : '',
  }
}
// Sent as text, not numbers: the date picks the half-year's legal cap, the rate type matters for the prepayment fee.
const TEXT_KEYS = ['contractDate', 'rateType']

const DEMO = termsToForm({ principal: 1500000, term_months: 48, monthly_payment: 56900, upfront_fees: 75000, monthly_fees: 2490, monthly_insurance: 3900, nominal_rate_pct: 29.9, stated_thm_pct: 39.9, late_interest_pct: 60, prepayment_fee_pct: 5, contract_date: '2026-11-20', rate_type: 'variable' })

export default function Calculator({ initial, country, fromContract }) {
  const [form, setForm] = useState(() => ({ ...Object.fromEntries([...FIELDS.map((f) => f.key), ...TEXT_KEYS].map((k) => [k, ''])), ...(initial || {}) }))
  const [res, setRes] = useState(null)
  const [error, setError] = useState('')

  async function run(values = form) {
    setError('')
    try {
      const payload = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '').map(([k, v]) => [k, TEXT_KEYS.includes(k) ? v : Number(String(v).replace(/\s/g, '').replace(',', '.'))]))
      setRes(await loanCalc({ ...payload, country }))
    } catch (e) { setError(e.message); setRes(null) }
  }
  useEffect(() => { if (initial?.principal) run(form) }, []) // prefilled from a contract: compute straight away

  const r = res?.results
  const fails = res?.checks.filter((c) => c.status === 'fail').length || 0

  return (
    <div className="calc-page">
      <div>
        <h1>What does this loan really cost?</h1>
        <p className="lead">Enter the numbers from the loan contract. We compute the real THM (total annual cost) from the money you actually get and pay, including the fees the contract leaves out, and check it against the legal limits.</p>
        {fromContract && <p className="small muted">Filled in from the contract you analysed. Check the numbers, then recalculate.</p>}
      </div>

      <div className="calc-grid">
        <form className="card calc-form" onSubmit={(e) => { e.preventDefault(); run() }}>
          {FIELDS.map((f) => (
            <label key={f.key}>
              <span>{f.label}{f.required && ' *'}</span>
              <div className="input-unit">
                <input inputMode="decimal" value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
                <span className="unit">{f.unit}</span>
              </div>
              {f.hint && <span className="small muted">{f.hint}</span>}
            </label>
          ))}
          <label>
            <span>Contract date</span>
            <input className="input" type="date" value={form.contractDate} onChange={(e) => setForm({ ...form, contractDate: e.target.value })} />
            <span className="small muted">The legal THM cap changes every half-year. Empty: today's cap.</span>
          </label>
          <label>
            <span>Interest rate type</span>
            <select className="input" value={form.rateType} onChange={(e) => setForm({ ...form, rateType: e.target.value })}>
              <option value="">Not sure</option>
              <option value="fixed">Fixed</option>
              <option value="variable">Variable</option>
            </select>
          </label>
          {error && <div className="alert risk" role="alert">{error}</div>}
          <div className="actions">
            <button className="btn" type="submit">Calculate</button>
            <button className="btn ghost" type="button" onClick={() => { setForm(DEMO); run(DEMO) }}>Demo loan</button>
          </div>
        </form>

        <div className="calc-out">
          {!res && <div className="card muted">The result appears here. Nothing you type is stored.</div>}
          {res && (
            <>
              <section className={`card verdict-mini ${fails ? 'sev-high' : 'sev-low'}`}>
                <span className="sev-pill">{fails ? `${fails} legal limit(s) broken` : 'No limit broken'}</span>
                <h2>You get {ft(r.netReceived)} and pay back {ft(r.totalPaid)}.</h2>
                <p>The loan costs you <strong>{ft(r.totalCost)}</strong>, that is {r.costPerBorrowed} Ft back for every 1 Ft you receive.</p>
                {r.overpayVsCap > 0 && (
                  <p className="pain">That is <strong>{ft(r.overpayVsCap)} more</strong> than the same money would cost at the highest THM the law allows ({r.capPct}%).</p>
                )}
              </section>

              <section className="stats">
                <div className="stat"><span className="small muted">Real THM</span><strong className={r.realThmPct > r.capPct ? 'bad' : ''}>{r.realThmPct ?? '–'}%</strong><span className="small">legal cap {r.capPct}%</span></div>
                <div className="stat"><span className="small muted">Monthly outgoing</span><strong>{ft(r.monthlyOutgoing)}</strong><span className="small">instalment + mandatory fees</span></div>
                <div className="stat"><span className="small muted">Fees outside the instalment</span><strong>{ft(r.hiddenFees)}</strong><span className="small">over the whole term</span></div>
              </section>

              <section className="thm-bar card">
                <div className="bar-row"><span>Legal cap</span><div className="bar-track"><div className="fill cap" style={{ width: `${Math.min(100, (r.capPct / Math.max(r.realThmPct || 0, r.capPct)) * 100)}%` }} /></div><b>{r.capPct}%</b></div>
                {res.inputs.statedThm && <div className="bar-row"><span>In the contract</span><div className="bar-track"><div className="fill stated" style={{ width: `${Math.min(100, (res.inputs.statedThm / Math.max(r.realThmPct || 0, r.capPct)) * 100)}%` }} /></div><b>{res.inputs.statedThm}%</b></div>}
                <div className="bar-row"><span>Real, with all fees</span><div className="bar-track"><div className="fill real" style={{ width: `${Math.min(100, ((r.realThmPct || 0) / Math.max(r.realThmPct || 0, r.capPct)) * 100)}%` }} /></div><b>{r.realThmPct}%</b></div>
                <p className="small muted">{res.capBasis ? `${res.capBasis.text} Source: ${res.capBasis.source}; rule: ${res.capBasis.rule}.` : `Cap = central bank base rate ${res.baseRate.value}% (${res.baseRate.source}) + 24 points.`}</p>
              </section>

              <section className="checks">
                {res.checks.map((c) => (
                  <article key={c.id} className={`check ${c.status}`}>
                    <header><span className="check-status">{c.status === 'fail' ? '✗' : c.status === 'pass' ? '✓' : '?'} {STATUS[c.status]}</span><h3>{c.title}</h3></header>
                    <p>{c.detail}</p>
                    <details>
                      <summary>⚖️ {c.law.ref}: {c.law.note}</summary>
                      {c.law.section ? (
                        <>
                          <p className="legal-text">{c.law.section.text}</p>
                          {c.law.section.kind === 'seed' && <p className="small warn">Development text, not yet the official version.</p>}
                          <a className="small" href={c.law.section.url} target="_blank" rel="noreferrer">Open the official law ↗</a>
                        </>
                      ) : <p className="small muted">See the section above.</p>}
                    </details>
                  </article>
                ))}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
