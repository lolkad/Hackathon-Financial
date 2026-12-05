import { useEffect, useRef } from 'react'

// Small confirm popup on a native <dialog>: Esc and the backdrop cancel, focus starts on Cancel.
export default function ConfirmDialog({ open, title, children, confirmLabel = 'Delete', onConfirm, onCancel }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="modal confirm"
      aria-labelledby="confirm-title"
      onCancel={(e) => { e.preventDefault(); onCancel() }}
      onClick={(e) => { if (e.target === ref.current) onCancel() }}
    >
      <h2 id="confirm-title">{title}</h2>
      {children}
      <div className="actions">
        <button type="button" className="btn ghost" autoFocus onClick={onCancel}>Cancel</button>
        <button type="button" className="btn danger" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </dialog>
  )
}
