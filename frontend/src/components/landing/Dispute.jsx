import { SectionHead } from './ui.jsx'

export default function Dispute({ t }) {
  return (
    <section id="dispute" className="tight">
      <div className="wrap">
        <SectionHead eyebrow={t.eyebrow} title={t.title} />
        <ol className="flow">
          {t.steps.map((s) => <li key={s.title}><h3>{s.title}</h3><p>{s.text}</p></li>)}
        </ol>
      </div>
    </section>
  )
}
