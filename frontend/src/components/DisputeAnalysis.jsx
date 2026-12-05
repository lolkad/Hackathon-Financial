import { useState } from 'react'
import { analyzeDispute } from '../api.js'
import { fmtDate } from '../cases.js'
import LegalBasis from './LegalBasis.jsx'

// Weighs both sides of the dispute at its current point on the life path:
// your arguments, the bank's (stated or likely) arguments, how to answer them, and the next step.
const STRENGTH = { strong: ['Strong for you', 'low'], moderate: ['Arguable', 'mid'], weak: ['Weak', 'high'] }
const STATUS = { conceded: 'Bank gave way', disputed: 'Bank disputes it', not_answered: 'No answer yet' }
const PATH = {
  send_complaint: 'Send the written complaint',
  wait: 'Wait for the reply',
  negotiate: 'Negotiate with the bank',
  new_complaint: 'Send a new, clarified complaint',
  pbt: 'Financial Arbitration Board (PBT)',
  mnb: 'MNB consumer protection',
  court: 'Court (ask for free legal aid first)',
  close: 'Close the case',
}
const huf = (n) => `${Math.round(n).toLocaleString('en-GB')} HUF`

// Only what the analysis needs leaves the browser; the name is sent so the server can alias it.
const payloadOf = (c) => ({
  contractType: c.contractType, institution: c.institution, risks: c.risks, loanTerms: c.loanTerms,
  stage: c.stage, sentAt: c.sentAt, reply: c.reply, review: c.review && { summary: c.review.summary },
  escalation: c.escalation, outcome: c.outcome, events: c.events, letter: c.letter && { body_en: c.letter.body_en },
  userNote: c.userNote, details: { name: c.details?.name || '' }, country: c.country,
})

export default function DisputeAnalysis({ c, set, country }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const a = c.analysis
  const stale = a && a.basedOnEvents !== c.events.length

  async function run() {
    setBusy(true); setError('')
    try {
      const res = await analyzeDispute({ case: payloadOf(c), country })
      set({ analysis: { ...res, at: new Date().toISOString(), basedOnEvents: c.events.length + 1 } }, 'Dispute analysed: both sides weighed.')
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  return (
    <section className="card analysis">
      <div className="analysis-head">
        <div>
          <h2>Dispute analysis: you vs. the bank</h2>
          <p className="small muted">Weighs both sides at the case's current stage, with law passages checked word for word. Not legal advice.</p>
        </div>
        <button className="btn" disabled={busy} onClick={run}>
          {busy ? 'Analysing… (about a minute)' : a ? 'Update analysis' : 'Analyse the dispute'}
        </button>
      </div>
      <label className="small">Your side of the story (optional): what happened, what the bank told you on the phone, payments made…
        <textarea className="textarea" rows={2} value={c.userNote || ''} onChange={(e) => set({ userNote: e.target.value })} />
      </label>
      {error && <div className="alert risk" role="alert">{error}</div>}
      {stale && <p className="small warn">The case has moved on since this analysis ({fmtDate(a.at)}). Update it to see where you stand now.</p>}

      {a && (
        <>
          <div className={`verdict analysis-verdict sev-${STRENGTH[a.overall_strength][1]}`}>
            <span className="sev-pill">Overall: {STRENGTH[a.overall_strength][0]}</span>
            <p>{a.summary}</p>
            <p className="small muted">{a.where_you_stand}</p>
          </div>

          {a.figures && (
            <div className="figures">
              <div><strong>{a.figures.realThmPct}%</strong><span>real THM</span></div>
              <div><strong>{a.figures.capPct}%</strong><span>legal cap</span></div>
              <div><strong>{huf(a.figures.overpayVsCap)}</strong><span>above a loan at the cap</span></div>
              <div><strong>{a.figures.failed.length}</strong><span>legal limits broken</span></div>
            </div>
          )}

          <div className="issues">
            {a.issues.map((i) => {
              const [label, sev] = STRENGTH[i.strength]
              return (
                <article key={i.risk_id} className={`issue sev-${sev}`}>
                  <header>
                    <h3>{i.title}</h3>
                    <span className="sev-pill">{label}</span>
                    <span className={`status ${i.status}`}>{STATUS[i.status]}</span>
                  </header>
                  <div className="sides">
                    <div className="side you"><span className="side-label">Your argument</span><p>{i.your_argument}</p></div>
                    <div className="side bank">
                      <span className="side-label">The bank {i.bank_argument_source === 'stated' ? 'says' : 'will likely say'}</span>
                      <p>{i.bank_argument}</p>
                    </div>
                  </div>
                  <p className="small"><strong>How to answer:</strong> {i.counter}</p>
                  {i.evidence?.length > 0 && <p className="small muted">Have ready: {i.evidence.join(' · ')}</p>}
                  <LegalBasis items={i.legal_basis} emptyText="No verified law passage found for this point yet." />
                </article>
              )
            })}
          </div>

          <div className="recommend">
            <strong>Recommended path: {PATH[a.recommended_path]}</strong>
            <p className="small">{a.path_reason}</p>
            <ol className="small">{a.next_steps.map((s) => <li key={s}>{s}</li>)}</ol>
            <p className="small"><strong>A fair outcome would be:</strong> {a.settlement}</p>
          </div>
          {a.watch_out?.length > 0 && (
            <ul className="small warn watch">{a.watch_out.map((w) => <li key={w}>⚠️ {w}</li>)}</ul>
          )}
          {a._citations?.rejected > 0 && <p className="small muted">{a._citations.rejected} citation(s) failed the word-for-word check and were removed.</p>}
        </>
      )}
    </section>
  )
}
