import { SectionHead } from './ui.jsx'

export default function Faq({ t }) {
  return (
    <section id="faq">
      <div className="wrap">
        <SectionHead eyebrow={t.eyebrow} title={t.title} />
        <div className="faq">
          {t.items.map((it) => (
            <details key={it.q} className="acc">
              <summary>{it.q}</summary>
              <p>{it.a}{it.guess && <span className="guess">{it.guess}</span>}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
