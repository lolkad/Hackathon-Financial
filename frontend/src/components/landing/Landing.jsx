import { useEffect, useMemo, useState } from 'react'
import '../../landing.css'
import en from '../../content/landing.en.js'
import hu from '../../content/landing.hu.js'
import { Logo } from './ui.jsx'
import Nav from './Nav.jsx'
import Hero from './Hero.jsx'
import HowItWorks from './HowItWorks.jsx'
import ClauseExplorer from './ClauseExplorer.jsx'
import CostCheck from './CostCheck.jsx'
import Dispute from './Dispute.jsx'
import Prices from './Prices.jsx'
import Trust from './Trust.jsx'
import Who from './Who.jsx'
import Faq from './Faq.jsx'
import FinalCta from './FinalCta.jsx'

// The HU button only exists once landing.hu.js has entries. Missing keys fall back to English.
const hasHu = Object.keys(hu).length > 0
const merged = Object.fromEntries(Object.entries(en).map(([k, v]) => [k, typeof v === 'object' ? { ...v, ...hu[k] } : (hu[k] ?? v)]))

export default function Landing({ onTry }) {
  const [lang, setLang] = useState('en')
  const copy = useMemo(() => (lang === 'hu' ? merged : en), [lang])

  useEffect(() => {
    document.documentElement.lang = lang
    return () => { document.documentElement.lang = 'en' }
  }, [lang])

  return (
    <div className="landing">
      <a className="skip" href="#main">{copy.nav.skip}</a>
      <Nav t={copy.nav} onTry={onTry} lang={lang} hasHu={hasHu} onToggleLang={() => setLang((l) => (l === 'en' ? 'hu' : 'en'))} />
      <main id="main">
        <Hero t={copy.hero} onTry={onTry} />
        <HowItWorks t={copy.how} />
        <ClauseExplorer t={copy.explorer} />
        <CostCheck t={copy.cost} />
        <Dispute t={copy.dispute} />
        <Prices t={copy.prices} />
        <Trust t={copy.trust} />
        <Who t={copy.who} />
        <Faq t={copy.faq} />
        <FinalCta t={copy.final} onTry={onTry} />
      </main>
      <footer>
        <div className="wrap">
          <Logo />
          <p>{copy.footer}</p>
        </div>
      </footer>
    </div>
  )
}
