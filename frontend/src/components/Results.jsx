import { useState } from 'react'
import ContractView, { sevClass, cleanText } from './ContractView.jsx'
import LegalBasis from './LegalBasis.jsx'
import Calculator, { termsToForm } from './Calculator.jsx'

const RISK_LABEL = { high: 'High risk', medium: 'Medium risk', low: 'Low risk' }
const TYPE_LABEL = {
  PERSON: 'name', ADDRESS: 'address', TAX_ID: 'tax ID', SOCIAL_SECURITY_NO: 'social security number',
  ID_CARD: 'ID card number', PHONE: 'phone number', EMAIL: 'email address',
  BANK_ACCOUNT: 'bank account number', IBAN: 'IBAN', DATE_OF_BIRTH: 'date of birth',
}

export default function Results({ data, onReset, onStartCase, country }) {
  const { text, analysis: a, privacy, meta } = data
  const [activeId, setActiveId] = useState(null)
  const [picked, setPicked] = useState(() => new Set(a.risks.filter((r) => r.severity === 'high').map((r) => r.id)))
  const toggle = (id) => setPicked((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n })
  const shown = cleanText(text)
  const isLoan = !!a.loan_terms?.is_loan
  const [tab, setTab] = useState('risks')
  const showCost = () => { setTab('cost'); document.getElementById('result-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }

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
        <div className="verdict-actions">
          {isLoan && <button className="btn" onClick={showCost}>See the real cost →</button>}
          <button className="btn ghost" onClick={onReset}>New analysis</button>
        </div>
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
          {a.risks.length > 0 && (
            <div className="case-bar">
              <span className="small">Disagree? Tick the clauses and we'll guide you through the complaint.</span>
              <button className="btn" disabled={!picked.size} onClick={() => onStartCase(a.risks.filter((r) => picked.has(r.id)))}>
                Start a dispute ({picked.size})
              </button>
            </div>
          )}
          {a.risks.map((r) => (
            <article
              key={r.id}
              id={`risk-${r.id}`}
              className={`risk sev-${sevClass(r.severity)} ${activeId === r.id ? 'active' : ''}`}
              onClick={() => select(r.id, 'quote')}
            >
              <header>
                <input
                  type="checkbox"
                  title="Include in the dispute"
                  checked={picked.has(r.id)}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => toggle(r.id)}
                />
                <span className="dot" />
                <h3>{r.title}</h3>
                <span className="muted small">{r.clause_ref}</span>
              </header>
              <p>{r.explanation}</p>
              <p className="todo"><strong>What to do:</strong> {r.what_to_do}</p>
              <LegalBasis items={r.legal_basis} emptyText="No law passage found for this point; worth having it checked." />
              {!shown.includes(r.quote) && (
                <p className="muted small">“{r.quote}”{r.quote_check === 'not_found' && ' (these exact words were not found in your document; check the clause yourself)'}</p>
              )}
            </article>
          ))}
        </section>

        <section className="contract-pane">
          <h2>The contract, highlighted</h2>
          <ContractView text={text} risks={a.risks} activeId={activeId} onSelect={select} />
        </section>
      </div>

      {a.questions_before_signing?.length > 0 && (
        <section className="card">
          <h2>Ask before you sign</h2>
          <ul className="checklist">
            {a.questions_before_signing.map((q) => <li key={q}>{q}</li>)}
          </ul>
        </section>
      )}

      </div>

      {privacy && (
        <section className="card privacy">
          <h2>🔒 How we protected your data</h2>
          {privacy.replaced.length ? (
            <p>
              The AI never saw your personal data. We replaced these with aliases:{' '}
              {privacy.replaced.map((p) => `${p.count} ${TYPE_LABEL[p.type] || p.type}`).join(', ')}.
            </p>
          ) : (
            <p>We found no personal data in the document.</p>
          )}
          <details>
            <summary>Show the exact text the AI received</summary>
            <pre>{cleanText(privacy.aiSawText)}</pre>
          </details>
        </section>
      )}

      {a.where_to_get_help?.length > 0 && (
        <section className="card">
          <h2>Where to get help</h2>
          <ul>
            {a.where_to_get_help.map((h) => (
              <li key={h.url}><a href={h.url} target="_blank" rel="noreferrer">{h.name}</a></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
