import { useEffect, useState } from 'react'
import { analyze, getJurisdictions } from './api.js'
import { useCases } from './cases.js'
import UploadForm from './components/UploadForm.jsx'
import Loading from './components/Loading.jsx'
import Results from './components/Results.jsx'
import CasesList from './components/CasesList.jsx'
import CaseView from './components/CaseView.jsx'
import Landing from './components/landing/Landing.jsx'
import { toggleTheme } from './useTheme.js'

export default function App() {
  // view: home | upload | loading | results | cases | case
  const [view, setView] = useState('home')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [caseId, setCaseId] = useState(null)
  const { cases, create, update, remove, merge, clear } = useCases()
  const [jurisdictions, setJurisdictions] = useState([])
  const [country, setCountry] = useState('hu')
  const [signed, setSigned] = useState(null)
  useEffect(() => { getJurisdictions().then(setJurisdictions).catch(() => {}) }, [])
  const jurisdiction = jurisdictions.find((j) => j.code === country)
  const openCase = (id) => { setCaseId(id); setView('case'); window.scrollTo(0, 0) }
  const current = cases.find((c) => c.id === caseId)

  async function run(input, isSigned) {
    setSigned(isSigned)
    setView('loading'); setError('')
    try {
      setData(await analyze({ ...input, country }))
      setView('results')
    } catch (err) {
      setError(err.message)
      setView('upload')
    }
  }

  const openCount = cases.filter((c) => c.stage !== 'closed').length

  if (view === 'home') {
    return <Landing onTry={() => { setView('upload'); window.scrollTo(0, 0) }} />
  }

  return (
    <div className="app">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="topbar nav-bar">
        <button className="brand logo" onClick={() => { setView('home'); window.scrollTo(0, 0) }}>
          <img className="logo-mark" src="/favicon.svg" alt="" aria-hidden="true" />Unscrewer
        </button>
        <span className="tagline">Your contract in plain English · Pilot: {jurisdiction ? `${jurisdiction.flag} ${jurisdiction.name}` : 'Hungary'}</span>
        <nav>
          <button className={view === 'cases' || view === 'case' ? 'nav-item active' : 'nav-item'} onClick={() => setView('cases')}>
            My disputes{openCount > 0 && <span className="badge">{openCount}</span>}
          </button>
          <button className="btn sm nav-cta" aria-current={view === 'upload' ? 'page' : undefined} onClick={() => { setView('upload'); window.scrollTo(0, 0) }}>+ New analysis</button>
        </nav>
      </header>
      <main id="main">
        {view === 'upload' && (
          <UploadForm onSubmit={run} error={error} jurisdictions={jurisdictions} country={country} setCountry={setCountry} />
        )}
        {view === 'loading' && <Loading />}
        {view === 'results' && data && (
          <Results
            data={data}
            country={country}
            signed={signed}
            setSigned={setSigned}
            onStartCase={(risks) => openCase(create({ contractType: data.analysis.contract_type, risks, country: data.meta?.country || country, loanTerms: data.analysis.loan_terms }))}
          />
        )}
        {view === 'cases' && <CasesList cases={cases} onOpen={openCase} onNew={() => setView('upload')} onImport={merge} onClear={clear} onDelete={remove} />}
        {view === 'case' && current && (
          <CaseView
            key={current.id}
            c={current}
            jurisdiction={jurisdictions.find((j) => j.code === (current.country || 'hu'))}
            update={update}
            onBack={() => setView('cases')}
            onDelete={() => { remove(current.id); setView('cases') }}
          />
        )}
      </main>
      <footer className="footer">
        <p>This is not legal advice. The analysis is for information only; get expert help before an important decision.</p>
        <button className="text-btn theme-toggle" onClick={toggleTheme}>◐ Light / dark theme</button>
      </footer>
    </div>
  )
}
