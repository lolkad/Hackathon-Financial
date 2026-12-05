import { useEffect, useState } from 'react'
import { analyze, getJurisdictions } from './api.js'
import { useCases } from './cases.js'
import UploadForm from './components/UploadForm.jsx'
import Loading from './components/Loading.jsx'
import Results from './components/Results.jsx'
import CasesList from './components/CasesList.jsx'
import CaseView from './components/CaseView.jsx'
import Calculator, { termsToForm } from './components/Calculator.jsx'
import Home from './components/Home.jsx'

function toggleTheme() {
  const root = document.documentElement
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  root.dataset.theme = dark ? 'light' : 'dark'
  localStorage.setItem('theme', root.dataset.theme)
}

export default function App() {
  // view: home | upload | loading | results | cases | case | calculator
  const [view, setView] = useState('home')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [caseId, setCaseId] = useState(null)
  const [calcInit, setCalcInit] = useState(null)
  const openCalc = (init = null) => { setCalcInit(init); setView('calculator'); window.scrollTo(0, 0) }
  const { cases, create, update, remove, merge, clear } = useCases()
  const [jurisdictions, setJurisdictions] = useState([])
  const [country, setCountry] = useState('hu')
  useEffect(() => { getJurisdictions().then(setJurisdictions).catch(() => {}) }, [])
  const jurisdiction = jurisdictions.find((j) => j.code === country)
  const openCase = (id) => { setCaseId(id); setView('case'); window.scrollTo(0, 0) }
  const current = cases.find((c) => c.id === caseId)

  async function run(input) {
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
    const go = (fn) => () => { fn(); window.scrollTo(0, 0) }
    return (
      <Home
        openCount={openCount}
        onAnalyze={go(() => setView('upload'))}
        onCalc={() => openCalc(null)}
        onCases={go(() => setView('cases'))}
      />
    )
  }

  return (
    <div className="app">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="topbar nav-bar">
        <button className="brand logo" onClick={() => { setView('home'); window.scrollTo(0, 0) }}>
          <i aria-hidden="true" />Unscrewer
        </button>
        <span className="tagline">Understand your contract, no lawyer needed · Pilot: {jurisdiction ? `${jurisdiction.flag} ${jurisdiction.name}` : 'Hungary'}</span>
        <nav>
          <button className={view === 'upload' ? 'nav-item active' : 'nav-item'} onClick={() => setView('upload')}>New analysis</button>
          <button className={view === 'calculator' ? 'nav-item active' : 'nav-item'} onClick={() => openCalc(null)}>Loan cost check</button>
          <button className={view === 'cases' || view === 'case' ? 'nav-item active' : 'nav-item'} onClick={() => setView('cases')}>
            My disputes{openCount > 0 && <span className="badge">{openCount}</span>}
          </button>
          <button className="nav-item theme-toggle" onClick={toggleTheme} aria-label="Switch between light and dark theme">◐</button>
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
            onReset={() => setView('upload')}
            onOpenCalc={() => openCalc(termsToForm(data.analysis.loan_terms))}
            onStartCase={(risks) => openCase(create({ contractType: data.analysis.contract_type, risks, country: data.meta?.country || country, loanTerms: data.analysis.loan_terms }))}
          />
        )}
        {view === 'calculator' && <Calculator key={JSON.stringify(calcInit)} initial={calcInit} fromContract={!!calcInit} country={country} />}
        {view === 'cases' && <CasesList cases={cases} onOpen={openCase} onNew={() => setView('upload')} onImport={merge} onClear={clear} />}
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
        This is not legal advice. The analysis is for information only; get expert help before an important decision.
      </footer>
    </div>
  )
}
