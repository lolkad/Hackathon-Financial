// Thin wrappers around design-system class names (see docs/design-system/README.md).

const cx = (...c) => c.filter(Boolean).join(' ')

// External target for the main call to action. Leave unset to open the app's own upload view.
// The team-only prototype address must not be hardcoded here (plain HTTP on a bare IP).
const APP_URL = import.meta.env.VITE_APP_URL

// "Try it now": a link when VITE_APP_URL is set, otherwise a button that opens the in-app upload view.
export function TryButton({ onTry, variant, size, children }) {
  const className = cx('btn', variant, size)
  if (APP_URL) return <a className={className} href={APP_URL}>{children}</a>
  return <button type="button" className={className} onClick={onTry}>{children}</button>
}

export function Eyebrow({ children }) {
  return <span className="eyebrow">{children}</span>
}

export function SectionHead({ eyebrow, title, lead, className }) {
  return (
    <div className={cx('head', className)}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2>{title}</h2>
      {lead && <p className="lead">{lead}</p>}
    </div>
  )
}

export function Logo() {
  return <a className="logo" href="#top"><img className="logo-mark" src="/favicon.svg" alt="" aria-hidden="true" />Unscrewer</a>
}
