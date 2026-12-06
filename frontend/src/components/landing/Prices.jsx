import pricing from '../../content/pricing.js'
import { SectionHead } from './ui.jsx'

export default function Prices({ t }) {
  return (
    <section id="prices">
      <div className="wrap">
        <SectionHead eyebrow={t.eyebrow} title={t.title} lead={pricing.total} />
        <div className="prices">
          {pricing.plans.map((p) => (
            <div key={p.id} className={`card sm price${p.featured ? ' featured' : ''}`}>
              <h3>{p.name}{p.planned && <span className="chip">{t.planned}</span>}</h3>
              <p className="amount"><b>{p.price}</b> <span>{p.per}</span></p>
              <ul>{p.items.map((i) => <li key={i}>{i}</li>)}</ul>
            </div>
          ))}
        </div>
        <p className="fine">{pricing.pilotNote}</p>
      </div>
    </section>
  )
}
