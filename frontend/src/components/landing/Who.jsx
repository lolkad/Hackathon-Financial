import { SectionHead } from './ui.jsx'

export default function Who({ t }) {
  return (
    <section className="tight">
      <div className="wrap">
        <SectionHead eyebrow={t.eyebrow} title={t.title} />
        <div className="who">
          {t.items.map((i) => <div key={i.title} className="card sm"><h3>{i.title}</h3><p>{i.text}</p></div>)}
        </div>
      </div>
    </section>
  )
}
