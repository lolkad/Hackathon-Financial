import { useRef, useState } from 'react'
import { SectionHead } from './ui.jsx'

const NEXT = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }

// Tabs pattern: arrow keys wrap, roving tabindex, panel is a polite live region labelled by the active tab.
export default function ClauseExplorer({ t }) {
  const [selected, setSelected] = useState(0)
  const tabRefs = useRef([])
  const n = t.clauses.length
  const c = t.clauses[selected]

  function onKeyDown(e, i) {
    const step = NEXT[e.key]
    if (!step) return
    e.preventDefault()
    const next = (i + step + n) % n
    setSelected(next)
    tabRefs.current[next]?.focus()
  }

  return (
    <section className="explore" id="see">
      <div className="wrap">
        <SectionHead eyebrow={t.eyebrow} title={t.title} lead={t.lead} />
        <div className="explorer">
          <div className="paper doc" role="tablist" aria-label={t.listLabel} id="clauses">
            <div className="top"><span>{t.docTop[0]}</span><span>{t.docTop[1]}</span></div>
            {t.clauses.map((cl, i) => (
              <button
                key={cl.tab}
                ref={(el) => { tabRefs.current[i] = el }}
                className="clause"
                role="tab"
                id={`t${i}`}
                aria-selected={i === selected}
                aria-controls="panel"
                tabIndex={i === selected ? 0 : -1}
                onClick={() => setSelected(i)}
                onKeyDown={(e) => onKeyDown(e, i)}
              >
                <b>{cl.tab}</b><span className="t">{cl.text}</span>
              </button>
            ))}
          </div>
          <aside className="paper panel" id="panel" role="tabpanel" aria-live="polite" aria-labelledby={`t${selected}`} tabIndex={0}>
            <span className="flag">{c.flag}</span>
            <h3>{c.title}</h3>
            <p className="why">{c.why}</p>
            <div className="calc">{c.calc[0]}<b>{c.calc[1]}</b>{c.calc[2]}</div>
            <div className="src"><b>{t.lawLabel}</b>{t.lawText}</div>
            <div className="ask"><b>{t.askLabel}</b>{c.ask}</div>
          </aside>
        </div>
      </div>
    </section>
  )
}
