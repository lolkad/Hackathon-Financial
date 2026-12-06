import { useState } from 'react'
import ContractView, { sevClass, cleanText } from './ContractView.jsx'
import LegalBasis from './LegalBasis.jsx'
import Calculator, { termsToForm } from './Calculator.jsx'
import pricing from '../content/pricing.js'

const RISK_LABEL = { high: 'High risk', medium: 'Medium risk', low: 'Low risk' }
const TYPE_LABEL = {
  PERSON: 'name', ADDRESS: 'address', TAX_ID: 'tax ID', SOCIAL_SECURITY_NO: 'social security number',
  ID_CARD: 'ID card number', PHONE: 'phone number', EMAIL: 'email address',
  BANK_ACCOUNT: 'bank account number', IBAN: 'IBAN', DATE_OF_BIRTH: 'date of birth',
}
const plural = (n, label) => `${n} ${label}${n === 1 ? '' : label.endsWith('s') ? 'es' : 's'}`
// "[PERSON_2]" -> "Name 2": what the user sees instead of the raw alias.
const friendly = (alias) => {
  const m = /^\[([A-Z_]+)_(\d+)\]$/.exec(alias)
  const label = m && TYPE_LABEL[m[1]]
  return label ? `${label[0].toUpperCase()}${label.slice(1)} ${m[2]}` : alias
}
const lawyerPlan = pricing.plans.find((p) => p.id === 'lawyer')

export default function Results({ data, onStartCase, country, signed, setSigned }) {
  const { text, analysis: a, privacy, meta } = data
  const [activeId, setActiveId] = useState(null)
  const [picked, setPicked] = useState(() => new Set())
  const [copied, setCopied] = useState(false)
  const toggle = (id) => setPicked((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n })
  const shown = cleanText(text)
  const isLoan = !!a.loan_terms?.is_loan
  const [tab, setTab] = useState('risks')
  const showCost = () => { setTab('cost'); document.getElementById('result-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }

  const startCase = () => onStartCase(a.risks.filter((r) => picked.has(r.id)))
  const caseBar = (
    <div className="case-bar">
      <span className="small">
        {picked.size ? `${picked.size} selected for your complaint.` : 'Disagree with a clause? Press + Complaint on it, and we guide you through the complaint.'}
      </span>
      <button className="btn" disabled={!picked.size} onClick={startCase}>
        {picked.size ? `Start the complaint (${picked.size})` : 'Pick a clause first'}
      </button>
    </div>
  )
  const questions = a.questions_before_signing || []
  async function copyQuestions() {
    const body = `Before I sign, please answer these questions about the contract:\n\n${questions.map((q, i) => `${i + 1}. ${q}`).join('\n')}`
    try { await navigator.clipboard.writeText(body); setCopied(true) } catch { setCopied(false) }
  }

  function select(id, target) {
    setActiveId(id)
    const el = document.getElementById(target === 'card' ? `risk-${id}` : `quote-${id}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <div className="results">
      <section className={`verdict sev-${sevClass(a.overall_risk)}`}>
        <div>
          <span className="sev-pill">{RISK_LABEL[a.overall_risk] || a.overall_risk}</span>
          <h1>{a.contract_type}</h1>
          <p>{a.summary}</p>
          {a._source === 'demo' && <p className="muted small">Demo mode: saved sample answer.</p>}
          {meta?.corpus && (
            <p className="muted small">
              Checked against {meta.sourcesUsed?.length || 0} law passages
              {meta.corpus.kind === 'seed' ? ' (development law texts, not yet the official download)' : meta.corpus.kind === 'official+seed' ? ` from ${meta.corpus.source}, with a few development texts where the official one is not downloaded yet` : ` from ${meta.corpus.source}`}.
              {a._citations?.rejected > 0 && ` ${a._citations.rejected} unverifiable citation(s) were removed.`}
            </p>
          )}
        </div>
        {isLoan && (
          <div className="verdict-actions">
            <button className="btn" onClick={showCost}>Real cost →</button>
          </div>
        )}
      </section>

      {a.key_numbers?.length > 0 && (
        <section className="numbers">
          {a.key_numbers.map((n) => (
            <div className="number" key={n.label}>
              <span className="muted small">{n.label}</span>
              <strong>{n.value}</strong>
              {n.note && <span className="small">{n.note}</span>}
            </div>
          ))}
        </section>
      )}

      <section className={`path-banner ${signed ? 'signed' : 'unsigned'}`}>
        {signed ? (
          <p><strong>You have signed this contract.</strong> If a clause looks wrong, press <b>+ Complaint</b> on it and we guide you through the complaint.</p>
        ) : (
          <p><strong>You have not signed yet.</strong> This is the best time to ask for changes. <a href="#ask">See the questions to ask</a>.</p>
        )}
        <button className="text-btn" onClick={() => setSigned(!signed)}>
          {signed ? 'Not signed yet?' : 'Already signed?'}
        </button>
      </section>

      {isLoan && (
        <div className="tabs" role="tablist" id="result-tabs">
          <button role="tab" id="tab-risks" aria-controls="panel-risks" aria-selected={tab === 'risks'} onClick={() => setTab('risks')}>Risks ({a.risks.length})</button>
          <button role="tab" id="tab-cost" aria-controls="panel-cost" aria-selected={tab === 'cost'} onClick={() => setTab('cost')}>Real loan cost</button>
        </div>
      )}

      {/* Both panels stay mounted so the calculator keeps its figures when switching tabs. */}
      {isLoan && (
        <div role="tabpanel" id="panel-cost" aria-labelledby="tab-cost" hidden={tab !== 'cost'}>
          <Calculator initial={termsToForm(a.loan_terms)} country={meta?.country || country} />
        </div>
      )}

      <div role="tabpanel" id="panel-risks" aria-labelledby="tab-risks" hidden={isLoan && tab !== 'risks'} className="results-panel">
      <div className="split">
        <section className="risks">
          <h2>Watch out for these ({a.risks.length})</h2>
          {signed && a.risks.length > 0 && a.risks.length <= 2 && caseBar}
          {a.risks.map((r) => (
            <article
              key={r.id}
              id={`risk-${r.id}`}
              className={`risk sev-${sevClass(r.severity)} ${activeId === r.id ? 'active' : ''}`}
              onClick={() => select(r.id, 'quote')}
            >
              <header>
                <span className="dot" />
                <h3>{r.title}</h3>
                <span className="muted small">{r.clause_ref}</span>
                {signed && (
                  <button
                    className={`btn sm ${picked.has(r.id) ? '' : 'ghost'} complaint-btn`}
                    aria-pressed={picked.has(r.id)}
                    onClick={(e) => { e.stopPropagation(); toggle(r.id) }}
                  >
                    {picked.has(r.id) ? '✓ In complaint' : '+ Complaint'}
                  </button>
                )}
              </header>
              <p>{r.explanation}</p>
              <p className="todo"><strong>What to do:</strong> {r.what_to_do}</p>
              <LegalBasis items={r.legal_basis} emptyText="No law passage found for this point; worth having it checked." />
              {!shown.includes(r.quote) && (
                <p className="muted small">“{r.quote}”{r.quote_check === 'not_found' && ' (these exact words were not found in your document; check the clause yourself)'}</p>
              )}
            </article>
          ))}
          {signed && a.risks.length > 2 && <div className="case-bar-sticky">{caseBar}</div>}
        </section>

        <section className="contract-pane">
          <h2>The contract, highlighted</h2>
          <ContractView text={text} risks={a.risks} activeId={activeId} onSelect={select} />
        </section>
      </div>

      {!signed && questions.length > 0 && (
        <section className="card" id="ask">
          <h2>Ask before you sign</h2>
          <p>Send these to the lender before you sign. The most important come first.</p>
          <ol className="questions">
            {questions.map((q) => <li key={q}>{q}</li>)}
          </ol>
          <div className="row-actions">
            <button className="btn" onClick={copyQuestions}>{copied ? '✓ Copied' : 'Copy the questions for the lender'}</button>
            <a className="text-btn" href="#help">Want a lawyer to ask for you?</a>
          </div>
        </section>
      )}

      </div>

      {privacy && (
        <section className="card privacy">
          <h2>🔒 Your details stayed with us</h2>
          {privacy.replaced.length ? (
            <>
              <p>
                Before sending the text to the AI, we swapped the personal details we found for aliases:{' '}
                {privacy.replaced.map((p) => plural(p.count, TYPE_LABEL[p.type] || p.type)).join(', ')}.
                Finding them is automatic and can miss something, so check what the AI received below.
              </p>
              {privacy.aliases?.length > 0 && (
                <ul className="alias-list">
                  {privacy.aliases.slice(0, 8).map((x) => (
                    <li key={x.alias}><span className="real">{x.value}</span> → <b>{friendly(x.alias)}</b></li>
                  ))}
                  {privacy.aliases.length > 8 && <li className="muted">and {privacy.aliases.length - 8} more</li>}
                </ul>
              )}
            </>
          ) : (
            <p>We found no personal details to hide. Check what the AI received below.</p>
          )}
          <details>
            <summary>See exactly what the AI received</summary>
            <pre>{cleanText(privacy.aiSawText)}</pre>
          </details>
        </section>
      )}

      {/* Lawyer wording is placeholder: have a Hungarian lawyer approve it before launch. */}
      <section className="card" id="help">
        <h2>Where to get help</h2>
        <div className="help-cols">
          <div>
            <h3>Free official help</h3>
            {a.where_to_get_help?.length > 0 ? (
              <ul>
                {a.where_to_get_help.map((h) => (
                  <li key={h.url}><a href={h.url} target="_blank" rel="noreferrer">{h.name}</a></li>
                ))}
              </ul>
            ) : <p>Public consumer protection bodies can help for free.</p>}
          </div>
          <div className="lawyer-box">
            <h3>A lawyer <span className="chip">Planned</span></h3>
            <p><strong>{lawyerPlan.price}</strong>, {lawyerPlan.per}.</p>
            <ol>{pricing.lawyerSteps.map((s) => <li key={s}>{s}</li>)}</ol>
            <button className="btn ghost sm" disabled>Coming soon</button>
            <p className="small muted">Not available in the prototype yet.</p>
          </div>
        </div>
      </section>
    </div>
  )
}
