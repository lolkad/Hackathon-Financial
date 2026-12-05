import { Eyebrow } from './ui.jsx'

// Demo loan figures. The cap bar is a percentage of the real THM bar (29.5 / 53.7 = 54.9%).
const pct = (n) => `${n}%`
const capWidth = (t) => `${Math.round((t.capThm / t.realThm) * 1000) / 10}%`

export default function CostCheck({ t }) {
  return (
    <section id="cost">
      <div className="wrap cost">
        <div className="head flush">
          <Eyebrow>{t.eyebrow}</Eyebrow>
          <h2>{t.title}</h2>
          <p className="lead">{t.lead}</p>
          <p className="fine">{t.fine}</p>
        </div>
        <div className="paper card">
          <Eyebrow>{t.card}</Eyebrow>
          <div className="bars" role="img" aria-label={t.barsLabel}>
            <div className="bar"><span>{t.realLabel}</span><div className="track"><div className="fill" style={{ width: '100%' }} /></div><b>{pct(t.realThm)}</b></div>
            <div className="bar"><span>{t.capLabel}</span><div className="track"><div className="fill cap" style={{ width: capWidth(t) }} /></div><b>{pct(t.capThm)}</b></div>
          </div>
          <div><p className="big">{t.excess}</p><p className="fine sub">{t.excessNote}</p></div>
        </div>
      </div>
    </section>
  )
}
