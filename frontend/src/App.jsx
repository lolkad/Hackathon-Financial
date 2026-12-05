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

export default function App() {
  // view: home | upload | loading | results | cases | case | calculator
  const [view, setView] = useState('home')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [caseId, setCaseId] = useState(null)
  const [calcInit, setCalcInit] = useState(null)
  const openCalc = (init = null) => { setCalcInit(init); setView('calculator'); window.scrollTo(0, 0) }
  const { cases, create, update, remove } = useCases()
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
      <header className="topbar">
        <button className="brand" onClick={() => { setView('home'); window.scrollTo(0, 0) }}>
          <span className="logo" aria-hidden="true" />Unscrewer
        </button>
        <span className="tagline">Understand your contract, no lawyer needed · Pilot: {jurisdiction ? `${jurisdiction.flag} ${jurisdiction.name}` : 'Hungary'}</span>
        <nav>
          <button className={view === 'upload' ? 'nav active' : 'nav'} onClick={() => setView('upload')}>New analysis</button>
          <button className={view === 'calculator' ? 'nav active' : 'nav'} onClick={() => openCalc(null)}>Loan cost check</button>
          <button className={view === 'cases' || view === 'case' ? 'nav active' : 'nav'} onClick={() => setView('cases')}>
            My disputes{openCount > 0 && <span className="badge">{openCount}</span>}
          </button>
        </nav>
      </header>
      <main>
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
        {view === 'cases' && <CasesList cases={cases} onOpen={openCase} onNew={() => setView('upload')} />}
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
