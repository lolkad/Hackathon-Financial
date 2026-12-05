import { TryButton } from './ui.jsx'

export default function Hero({ t, onTry }) {
  return (
    <header className="hero" id="top">
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <span className="pill"><b />{t.pill}</span>
          <h1>{t.title} <span className="mk">{t.titleMark}</span></h1>
          <p className="lead">{t.lead}</p>
          <div className="cta-row">
            <TryButton onTry={onTry}>{t.cta}</TryButton>
            <a className="btn ghost" href="#see">{t.secondary}</a>
          </div>
          <p className="fine"><b>{t.fineBold}</b>{t.fine}</p>
        </div>
        <div className="hero-visual">
          <div className="paper doc" aria-label={t.docLabel}>
            <div className="top"><span>{t.docTop[0]}</span><span>{t.docTop[1]}</span></div>
            {t.clauses.map((c) => (
              <p key={c.num} className={c.hl ? undefined : 'dim'}>
                {c.num} {c.hl ? <span className={c.late ? 'hl sweep b' : 'hl sweep'}>{c.text}</span> : c.text}
              </p>
            ))}
            <p className="eg">{t.eg}</p>
          </div>
          <div className="inverse-panel note"><b>{t.noteTitle}</b>{t.note}</div>
        </div>
        <div className="proof">
          {t.proof.map((p) => <div key={p} className="card sm">{p}</div>)}
        </div>
      </div>
    </header>
  )
}
