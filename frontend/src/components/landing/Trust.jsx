import { Eyebrow, SectionHead } from './ui.jsx'

// Hand-drawn 24px stroke icons (open item: swap for one icon set, e.g. Lucide, ~1.8px stroke).
const ICONS = {
  person: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  shield: <path d="M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6l-8-3z" />,
}

export default function Trust({ t }) {
  return (
    <section id="trust">
      <div className="wrap trust">
        <div>
          <SectionHead className="sm" eyebrow={t.eyebrow} title={t.title} />
          <div className="rules">
            {t.rules.map((r) => (
              <div key={r.title} className="rule">
                <i><svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[r.icon]}</svg></i>
                <div><h3>{r.title}</h3><p>{r.text}</p></div>
              </div>
            ))}
          </div>
        </div>
        <div className="inverse-panel never">
          <Eyebrow>{t.promiseEyebrow}</Eyebrow>
          <p className="q"><s>{t.never}</s></p>
          <p className="q">{t.instead}</p>
          <p>{t.promise}</p>
        </div>
      </div>
    </section>
  )
}
