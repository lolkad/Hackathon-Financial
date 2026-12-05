import { useRef, useState } from 'react'
import ConfirmDialog from './ConfirmDialog.jsx'
import { DEADLINES, addDays, daysLeft, fmtDate, exportCases, importCases } from '../cases.js'

const STAGE_LABEL = {
  letter: 'Writing complaint', waiting: 'Waiting for the bank', review: 'Reviewing reply',
  escalated: 'Arbitration / MNB', closed: 'Closed',
}

export default function CasesList({ cases, onOpen, onNew, onImport, onClear, onDelete }) {
  const fileRef = useRef(null)
  const [msg, setMsg] = useState('')
  // What the confirm popup is about: { id, name } for one dispute, 'all' for everything, null when closed.
  const [confirm, setConfirm] = useState(null)

  // Backup, restore and delete-all. The password never leaves the browser.
  async function backup() {
    const pw = window.prompt('Choose a password for the backup file. You need it to restore; we cannot recover it.')
    if (!pw) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(await exportCases(cases, pw))
    a.download = `unscrewer-disputes-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setMsg(`Backup saved with ${cases.length} dispute(s).`)
  }
  async function restore(file) {
    if (!file) return
    const pw = window.prompt('Password of the backup file:')
    if (!pw) return
    try {
      const imported = await importCases(await file.text(), pw)
      onImport(imported)
      setMsg(`Restored ${imported.length} dispute(s).`)
    } catch (e) { setMsg(e.message) }
  }
  function confirmDelete() {
    if (confirm === 'all') {
      onClear()
      setMsg('All disputes deleted from this browser.')
    } else {
      onDelete(confirm.id)
      setMsg(`Deleted the dispute with ${confirm.name}.`)
    }
    setConfirm(null)
  }

  return (
    <div className="cases">
      <div className="case-head">
        <h1>My disputes</h1>
      </div>
      <p className="muted">Your disputes are stored only in this browser, never on our server. Clearing your browser data deletes them, so save a backup to keep them or to move them to another device.</p>
      <div className="actions">
        <button className="btn ghost sm" disabled={!cases.length} onClick={backup}>Save backup (encrypted)</button>
        <button className="btn ghost sm" onClick={() => fileRef.current?.click()}>Restore from backup</button>
        <button className="btn ghost sm" disabled={!cases.length} onClick={() => setConfirm('all')}>Delete everything</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { restore(e.target.files?.[0]); e.target.value = '' }} />
      </div>
      {msg && <p className="small" role="status">{msg}</p>}
      {cases.length === 0 && (
        <div className="card">
          <p>No disputes yet. Analyse a contract, then start a dispute from its risks.</p>
          <button className="btn" onClick={onNew}>Analyse a contract</button>
        </div>
      )}
      {cases.map((c) => {
        const due = c.stage === 'waiting' && c.sentAt && daysLeft(addDays(c.sentAt, DEADLINES.bankReply))
        const name = c.institution || 'Financial institution'
        return (
          <div key={c.id} className="case-item">
          <button className="case-row" onClick={() => onOpen(c.id)}>
            <div>
              <strong>{name}</strong>
              <span className="muted small"> · {c.contractType} · {fmtDate(c.createdAt)}</span>
            </div>
            <span className={`stage-tag ${c.stage}`}>
              {STAGE_LABEL[c.stage]}{due !== false && due !== undefined && due !== null ? ` · ${due >= 0 ? `${due} days left` : 'overdue'}` : ''}
            </span>
          </button>
          <button className="case-del" aria-label={`Delete the dispute with ${name}`} title="Delete" onClick={() => setConfirm({ id: c.id, name })}>×</button>
          </div>
        )
      })}

      <ConfirmDialog
        open={!!confirm}
        title={confirm === 'all' ? 'Delete all disputes?' : 'Delete this dispute?'}
        confirmLabel={confirm === 'all' ? 'Delete all' : 'Delete'}
        onConfirm={confirmDelete}
        onCancel={() => setConfirm(null)}
      >
        <p>{confirm === 'all'
          ? 'Every dispute is removed from this browser.'
          : `The dispute with ${confirm?.name}, its letter and its timeline are removed from this browser.`} This cannot be undone unless you have a backup file.</p>
      </ConfirmDialog>
    </div>
  )
}
