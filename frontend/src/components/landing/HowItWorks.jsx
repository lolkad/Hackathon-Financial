import { SectionHead } from './ui.jsx'

export default function HowItWorks({ t }) {
  return (
    <section id="how">
      <div className="wrap">
        <SectionHead eyebrow={t.eyebrow} title={t.title} />
        <div className="steps">
          {t.steps.map((s) => (
            <div key={s.title} className="card step">
              <h3>{s.title}</h3>
              <p>{s.text}</p>
              {s.chips && <div className="chip-row">{s.chips.map((c) => <span key={c} className="chip">{c}</span>)}</div>}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
