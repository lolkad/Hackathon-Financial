import { useState } from 'react'
import { draftComplaint, reviewReply, extractText } from '../api.js'
import { DEADLINES as DEFAULT_DEADLINES, addDays, daysLeft, fmtDate, today, fillLetter } from '../cases.js'
import LegalBasis from './LegalBasis.jsx'
import DisputeAnalysis from './DisputeAnalysis.jsx'

const STAGES = ['letter', 'waiting', 'review', 'escalated', 'closed']
const NEXT_LABEL = {
  close: 'Close the case: the problem is solved',
  pbt: 'Financial Arbitration Board (PBT)',
  mnb: 'Hungarian National Bank (MNB) consumer protection',
  new_complaint: 'A new, clarified complaint',
}
const OUTCOME_LABEL = { accepted: 'Accepted', partial: 'Partly accepted', rejected: 'Rejected', unclear: 'Unclear' }

const ESCALATION = {
  pbt: {
    name: 'Financial Arbitration Board (Pénzügyi Békéltető Testület, PBT)',
    url: 'https://www.mnb.hu/bekeltetes',
    when: 'For contract disputes: fees, interest, terms, settled out of court. The procedure closes within 90 days.',
    attach: ['The contract', 'The complaint letter you sent', "The bank's reply (or proof that none came)", 'A power of attorney, if someone represents you'],
    warn: 'If you go to court in the meantime, the PBT procedure is no longer available.',
  },
  mnb: {
    name: 'MNB Financial Consumer Protection Centre',
    url: 'https://www.mnb.hu/fogyasztovedelem',
    when: "When the bank broke a rule, e.g. did not reply within 30 days or did not address your points. It does not decide individual contract disputes.",
    attach: ['The complaint letter and proof of sending', "The bank's reply, if any", 'The contract'],
    warn: 'The MNB has up to six months to decide.',
  },
}

export default function CaseView({ c, update, onBack, onDelete, jurisdiction }) {
  const DEADLINES = jurisdiction
    ? { bankReply: jurisdiction.deadlines.bankReplyDays.value, pbt: jurisdiction.deadlines.arbitrationDays.value }
    : DEFAULT_DEADLINES
  const country = c.country || 'hu'
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [sentDate, setSentDate] = useState(today())
  const [replyDraft, setReplyDraft] = useState(c.reply || '')
  const [replyNote, setReplyNote] = useState('')
  const stageIdx = STAGES.indexOf(c.stage)
  const set = (patch, event) => update(c.id, patch, event)

  async function run(label, fn) {
    setBusy(label); setError('')
    try { await fn() } catch (e) { setError(e.message) } finally { setBusy('') }
  }

  // The reply deadline runs from delivery; the sending date stands in until the user enters it.
  const deadline = c.sentAt && addDays(c.receivedAt || c.sentAt, DEADLINES.bankReply)
  const left = deadline && daysLeft(deadline)
  const overdue = c.stage === 'waiting' && left < 0
  const filled = c.letter ? fillLetter(c.letter.body, c) : ''

  function download() {
    const blob = new Blob([`${fillLetter(c.letter.subject, c)}\n\n${filled}`], { type: 'text/plain;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'complaint-letter-hu.txt'
    a.click()
  }

  const step = (idx) => (stageIdx > idx ? 'done' : stageIdx === idx ? 'active' : 'todo')

  return (
    <div className="case">
      <div className="case-head">
        <button className="btn ghost" onClick={onBack}>← My disputes</button>
        <div>
          <h1>Dispute: {c.institution || 'financial institution'}</h1>
          <p className="muted">{c.contractType} · started {fmtDate(c.createdAt)} · {c.risks.length} disputed clause(s)</p>
        </div>
      </div>
      {error && <div className="alert risk" role="alert">{error}</div>}

      <ol className="timeline">
        {/* 0. Problem */}
        <li className="done">
          <h3>Problem identified</h3>
          <ul className="small">
            {c.risks.map((r) => <li key={r.id}><strong>{r.title}</strong> ({r.clause_ref}){r.legal_basis?.length ? ` · ${[...new Set(r.legal_basis.map((b) => b.ref))].join(', ')}` : ''}</li>)}
          </ul>
        </li>

        {/* 1. Complaint letter */}
        <li className={step(0)}>
          <h3>1. Complaint letter to the bank</h3>
          {c.stage === 'letter' ? (
            <div className="stage-body">
              <p className="small muted">Under Hungarian rules you first have to complain to the institution in writing. Your details are filled into the letter only here in your browser; the AI never sees them.</p>
              <div className="grid2">
                <label>Institution name<input className="input" value={c.institution} onChange={(e) => set({ institution: e.target.value })} placeholder="e.g. VillámKölcsön Zrt." /></label>
                <label>Contract number<input className="input" value={c.details.contractNo} onChange={(e) => set({ details: { ...c.details, contractNo: e.target.value } })} /></label>
                <label>Your name<input className="input" value={c.details.name} onChange={(e) => set({ details: { ...c.details, name: e.target.value } })} /></label>
                <label>Your address<input className="input" value={c.details.address} onChange={(e) => set({ details: { ...c.details, address: e.target.value } })} /></label>
              </div>
              <label>Anything else to add? (optional)
                <textarea className="textarea" rows={2} value={c.note} onChange={(e) => set({ note: e.target.value })} />
              </label>
              <button className="btn" disabled={!!busy} onClick={() => run('letter', async () => {
                const letter = await draftComplaint({ contractType: c.contractType, risks: c.risks, note: c.note, country })
                set({ letter }, 'Complaint letter drafted.')
              })}>
                {busy === 'letter' ? 'Writing the letter…' : c.letter ? 'Rewrite' : 'Write the complaint letter with AI'}
              </button>
              {c.letter && (
                <>
                  <div className="letter-pair">
                    <div className="letter">
                      <span className="small muted">To send, in Hungarian (editable)</span>
                      <strong>Tárgy: {fillLetter(c.letter.subject, c)}</strong>
                      <textarea className="textarea" rows={16} value={filled} onChange={(e) => set({ letter: { ...c.letter, body: e.target.value } })} />
                    </div>
                    {c.letter.body_en && (
                      <div className="letter">
                        <span className="small muted">English translation, for you</span>
                        <strong>Subject: {fillLetter(c.letter.subject_en || '', c)}</strong>
                        <div className="translation">{fillLetter(c.letter.body_en, c)}</div>
                      </div>
                    )}
                  </div>
                  <LegalBasis items={c.letter.legal_basis} />
                  <div className="actions">
                    <button className="btn ghost" onClick={() => navigator.clipboard.writeText(filled)}>Copy</button>
                    <button className="btn ghost" onClick={download}>Download</button>
                  </div>
                  <div className="sent-row">
                    <label>Date sent<input className="input" type="date" value={sentDate} max={today()} onChange={(e) => setSentDate(e.target.value)} /></label>
                    <button className="btn" onClick={() => set({ stage: 'waiting', sentAt: new Date(sentDate).toISOString() }, `Complaint sent (${fmtDate(sentDate)}).`)}>
                      I sent it
                    </button>
                  </div>
                  <p className="small muted">Tip: send it by registered mail with return receipt, or by email, and keep the proof.</p>
                </>
              )}
            </div>
          ) : c.sentAt && <p className="small muted">Sent: {fmtDate(c.sentAt)}</p>}
        </li>

        {/* 2. Waiting for the bank */}
        <li className={step(1)}>
          <h3>2. The bank's reply</h3>
          {deadline && <p className="small">Reply deadline: <strong>{fmtDate(deadline)}</strong> ({DEADLINES.bankReply} days from delivery, {jurisdiction?.deadlines.bankReplyDays.source || 'by law'}){!c.receivedAt && ' · counted from the sending date; if it was delivered later, the deadline moves later'}</p>}
          {c.stage === 'waiting' && (
            <label className="small">Delivered on (optional, e.g. from the return receipt)
              <input className="input" type="date" value={c.receivedAt ? c.receivedAt.slice(0, 10) : ''} min={c.sentAt?.slice(0, 10)} max={today()} onChange={(e) => set({ receivedAt: e.target.value ? new Date(e.target.value).toISOString() : null })} />
            </label>
          )}
          {c.stage === 'waiting' && (
            <div className="stage-body">
              <div className={`countdown ${overdue ? 'over' : ''}`}>
                {overdue ? `The deadline passed ${-left} day(s) ago.` : `${left} day(s) left until the deadline.`}
              </div>
              <label className="small">Got the reply on paper or as a PDF? Upload it (PDF or photos, one per page):
                <input type="file" accept=".pdf,application/pdf,image/*" multiple disabled={!!busy} onChange={(e) => {
                  const files = [...(e.target.files || [])]
                  e.target.value = ''
                  if (files.length) run('extract', async () => {
                    const r = await extractText(files, country)
                    setReplyDraft(r.text)
                    setReplyNote(r.extraction?.warnings?.join(' ') || '')
                  })
                }} />
              </label>
              {busy === 'extract' && <p className="small muted">Reading the document…</p>}
              {replyNote && <p className="small warn">{replyNote}</p>}
              <label>Or paste it here (any language), and check the text before reviewing:
                <textarea className="textarea" rows={6} value={replyDraft} onChange={(e) => setReplyDraft(e.target.value)} placeholder="Text of the bank's reply…" />
              </label>
              <div className="actions">
                <button className="btn" disabled={!!busy || replyDraft.trim().length < 20} onClick={() => run('review', async () => {
                  const daysSinceSent = Math.floor((Date.now() - new Date(c.sentAt)) / 864e5)
                  const review = await reviewReply({ risks: c.risks, reply: replyDraft, daysSinceSent, country, names: [c.details?.name].filter(Boolean) })
                  set({ stage: 'review', reply: replyDraft, review }, 'Reply received and reviewed by AI.')
                })}>{busy === 'review' ? 'Reviewing…' : 'Review the reply'}</button>
                <button className="btn ghost" onClick={() => setReplyDraft('Tisztelt Ügyfelünk! Panaszát kivizsgáltuk. Az előtörlesztési díjat a jogszabályi maximumra, 1 %-ra módosítjuk. A kamatmódosításra, a szerződéskezelési díjra és a felmondási feltételekre vonatkozó kifogásait nem tudjuk elfogadni, mivel azok az Általános Szerződési Feltételekben szerepelnek, amelyeket Ön aláírásával elfogadott. Üdvözlettel: Ügyfélszolgálat')}>Demo reply</button>
                {overdue && (
                  <button className="btn ghost" onClick={() => set({ stage: 'escalated', escalation: { type: 'mnb', at: null } }, 'The bank did not reply in time.')}>
                    They didn't reply
                  </button>
                )}
              </div>
            </div>
          )}
        </li>

        {/* 3. Review of the reply */}
        <li className={step(2)}>
          <h3>3. What does the reply mean?</h3>
          {c.review && (
            <div className="stage-body">
              <p className={`sev-${{ accepted: "low", partial: "mid" }[c.review.outcome] || "high"}`}><span className="sev-pill">{OUTCOME_LABEL[c.review.outcome]}</span> {c.review.summary}</p>
              {c.review.points?.length > 0 && (
                <ul className="small">{c.review.points.map((p) => <li key={p.title}><strong>{p.title}</strong>: {p.bank_position} <span className="muted">({{ yes: 'answered', partly: 'answered only in general terms', no: 'not addressed' }[p.addressed]})</span></li>)}</ul>
              )}
              {c.review.unanswered_points?.length > 0 && (
                <>
                  <p className="small"><strong>Points left unanswered:</strong></p>
                  <ul className="small">{c.review.unanswered_points.map((p) => <li key={p}>{p}</li>)}</ul>
                </>
              )}
              <div className="recommend">
                <strong>Recommended next step: {NEXT_LABEL[c.review.recommended_next]}</strong>
                <p className="small">{c.review.explanation}</p>
                <ol className="small">{c.review.next_steps.map((s) => <li key={s}>{s}</li>)}</ol>
              </div>
              <LegalBasis items={c.review.legal_basis} />
              {c.stage === 'review' && (
                <div className="actions">
                  <button className="btn" onClick={() => set({ stage: 'escalated', escalation: { type: c.review.recommended_next === 'mnb' ? 'mnb' : 'pbt', at: null } }, 'Escalated to the next forum.')}>Escalate</button>
                  <button className="btn ghost" onClick={() => set({ stage: 'closed', outcome: "The bank's reply settled the matter." }, 'Case closed: solved.')}>Solved, close it</button>
                  <button className="btn ghost" onClick={() => set({ stage: 'letter', letter: null, review: null, reply: '' }, 'Starting a new complaint.')}>Write a new complaint</button>
                </div>
              )}
            </div>
          )}
        </li>

        {/* 4. Escalation */}
        <li className={step(3)}>
          <h3>4. Escalate: Arbitration Board or MNB</h3>
          {c.escalation && (() => {
            // Forum rules with their legal sources come from the server (checked against the law text).
            const e = jurisdiction?.procedures?.[c.escalation.type] || ESCALATION[c.escalation.type]
            const other = c.escalation.type === 'pbt' ? 'mnb' : 'pbt'
            return (
              <div className="stage-body">
                <p><strong><a href={e.url} target="_blank" rel="noreferrer">{e.name}</a></strong></p>
                <p className="small">{e.when}</p>
                {e.facts?.length > 0 && (
                  <ul className="small">{e.facts.map((f) => <li key={f.source}>{f.text} <span className="muted">({f.source}{f.verified ? '' : ', not checked against the official text'})</span></li>)}</ul>
                )}
                <p className="small"><strong>Attach:</strong></p>
                <ul className="checklist small">{e.attach.map((a) => <li key={a}>{a}</li>)}</ul>
                <p className="small warn">⚠️ {e.warn?.text || e.warn}{e.warn?.source && <span className="muted"> ({e.warn.source})</span>}</p>
                {c.stage === 'escalated' && !c.escalation.at && (
                  <div className="actions">
                    <button className="btn" onClick={() => set({ escalation: { ...c.escalation, at: new Date().toISOString() } }, `Application filed: ${e.name}.`)}>I filed the application</button>
                    <button className="btn ghost" onClick={() => set({ escalation: { type: other, at: null } })}>Instead: {(jurisdiction?.procedures?.[other] || ESCALATION[other]).name}</button>
                  </div>
                )}
                {c.escalation.at && (
                  <>
                    <p className="small">Filed: {fmtDate(c.escalation.at)}{c.escalation.type === 'pbt' && <> · expected decision by: <strong>{fmtDate(addDays(c.escalation.at, DEADLINES.pbt))}</strong></>}</p>
                    {c.stage === 'escalated' && (
                      <div className="actions">
                        <button className="btn" onClick={() => set({ stage: 'closed', outcome: 'Decision in your favour.' }, 'Case closed: favourable decision.')}>Favourable decision</button>
                        <button className="btn ghost" onClick={() => set({ stage: 'closed', outcome: 'Decision against you. The next option is court; ask about legal aid first.' }, 'Case closed: unfavourable decision.')}>Unfavourable decision</button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )
          })()}
        </li>

        {/* 5. Closed */}
        <li className={c.stage === 'closed' ? 'done' : 'todo'}>
          <h3>5. Closed</h3>
          {c.outcome && <p>{c.outcome}</p>}
        </li>
      </ol>

      <DisputeAnalysis c={c} set={set} country={country} />

      <section className="card">
        <h2>Log</h2>
        <ul className="log small">
          {[...c.events].reverse().map((ev, i) => <li key={i}><span className="muted">{fmtDate(ev.at)}</span> {ev.text}</li>)}
        </ul>
        <button className="btn ghost sm" onClick={onDelete}>Delete dispute</button>
      </section>
    </div>
  )
}
