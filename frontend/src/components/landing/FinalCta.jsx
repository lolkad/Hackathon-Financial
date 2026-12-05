import { TryButton } from './ui.jsx'

export default function FinalCta({ t, onTry }) {
  return (
    <section id="start" className="tight">
      <div className="wrap">
        <div className="inverse-panel final">
          <h2>{t.title}</h2>
          <p className="lead">{t.lead}</p>
          <TryButton variant="inverse" onTry={onTry}>{t.cta}</TryButton>
          <p className="fine">{t.fine}</p>
        </div>
      </div>
    </section>
  )
}
