import { useMemo } from 'react'

// Markdown markers are dropped for display; quotes from the AI never include them.
export const cleanText = (text) =>
  text.replace(/\*\*/g, '').replace(/^#{1,6}\s+/gm, '')

// Splits the contract into plain and highlighted segments, one highlight per risk.
function segments(text, risks) {
  const ranges = []
  for (const r of risks) {
    if (!r.quote) continue
    const start = text.indexOf(r.quote)
    if (start === -1) continue
    const end = start + r.quote.length
    if (ranges.some((x) => start < x.end && end > x.start)) continue
    ranges.push({ start, end, risk: r })
  }
  ranges.sort((a, b) => a.start - b.start)
  const out = []
  let pos = 0
  for (const x of ranges) {
    if (x.start > pos) out.push({ text: text.slice(pos, x.start) })
    out.push({ text: text.slice(x.start, x.end), risk: x.risk })
    pos = x.end
  }
  out.push({ text: text.slice(pos) })
  return out
}

export default function ContractView({ text, risks, activeId, onSelect }) {
  const segs = useMemo(() => segments(cleanText(text), risks), [text, risks])
  return (
    <div className="contract">
      {segs.map((s, i) =>
        s.risk ? (
          <mark
            key={i}
            id={`quote-${s.risk.id}`}
            className={`sev-${sevClass(s.risk.severity)} ${activeId === s.risk.id ? 'active' : ''}`}
            onClick={() => onSelect(s.risk.id, 'card')}
            title={s.risk.title}
          >
            {s.text}
          </mark>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </div>
  )
}

export const sevClass = (s) => ({ high: 'high', medium: 'mid', low: 'low' })[s] || 'low'
