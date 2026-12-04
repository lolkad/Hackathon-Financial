import { DEADLINES, addDays, daysLeft, fmtDate } from '../cases.js'

const STAGE_LABEL = {
  letter: 'Writing complaint', waiting: 'Waiting for the bank', review: 'Reviewing reply',
  escalated: 'Arbitration / MNB', closed: 'Closed',
}

export default function CasesList({ cases, onOpen, onNew }) {
  return (
    <div className="cases">
      <div className="case-head">
        <h1>My disputes</h1>
      </div>
      <p className="muted">Your disputes are stored only in this browser, never on our server.</p>
      {cases.length === 0 && (
        <div className="card">
          <p>No disputes yet. Analyse a contract, then start a dispute from its risks.</p>
          <button className="primary" onClick={onNew}>Analyse a contract</button>
        </div>
      )}
      {cases.map((c) => {
        const due = c.stage === 'waiting' && c.sentAt && daysLeft(addDays(c.sentAt, DEADLINES.bankReply))
        return (
          <button key={c.id} className="case-row" onClick={() => onOpen(c.id)}>
            <div>
              <strong>{c.institution || 'Financial institution'}</strong>
              <span className="muted small"> · {c.contractType} · {fmtDate(c.createdAt)}</span>
            </div>
            <span className={`stage-tag ${c.stage}`}>
              {STAGE_LABEL[c.stage]}{due !== false && due !== undefined && due !== null ? ` · ${due >= 0 ? `${due} days left` : 'overdue'}` : ''}
            </span>
          </button>
        )
      })}
    </div>
  )
}
