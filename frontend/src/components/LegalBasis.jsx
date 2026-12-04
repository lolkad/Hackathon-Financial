// Shows the law passages that back a finding. Every item here was checked by the server:
// the quote appears word for word in the official (or seed) law text.
export default function LegalBasis({ items = [], emptyText }) {
  if (!items.length) {
    return emptyText ? <p className="legal-none small">⚖️ {emptyText}</p> : null
  }
  return (
    <div className="legal" onClick={(e) => e.stopPropagation()}>
      {items.map((b, i) => (
        <details key={i} className="legal-item">
          <summary>
            <span className="legal-ref">⚖️ {b.ref}</span>
            <span className="legal-quote">“{b.quote}”</span>
            <span className="verified" title="This quote was found word for word in the law text">✓ verified</span>
          </summary>
          <div className="legal-body">
            <p className="small muted">{b.law}</p>
            <p className="legal-text">{b.sectionText}</p>
            {b.corpus === 'seed' && <p className="small warn">Development text, not yet the official version.</p>}
            <a className="small" href={b.url} target="_blank" rel="noreferrer">Open the official law ↗</a>
          </div>
        </details>
      ))}
    </div>
  )
}
