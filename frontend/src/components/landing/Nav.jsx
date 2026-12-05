import { Logo, TryButton } from './ui.jsx'

export default function Nav({ t, onTry, lang, onToggleLang, hasHu }) {
  return (
    <nav className="nav-bar" aria-label={t.label}>
      <div className="wrap nav">
        <Logo />
        <div className="nav-links">
          {t.links.map((l) => <a key={l.href} href={l.href}>{l.text}</a>)}
          {hasHu && (
            <button id="langbtn" type="button" aria-label={t.langLabel} onClick={onToggleLang}>
              {lang === 'en' ? 'HU' : 'EN'}
            </button>
          )}
          <TryButton size="sm" onTry={onTry}>{t.cta}</TryButton>
        </div>
      </div>
    </nav>
  )
}
