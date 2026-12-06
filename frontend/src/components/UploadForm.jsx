import { useState } from 'react'
import demoContract from '../demoContract.md?raw'
import pricing from '../content/pricing.js'

const plan = (id) => pricing.plans.find((p) => p.id === id)

export default function UploadForm({ onSubmit, error, jurisdictions = [], country, setCountry }) {
  // Several files are allowed: e.g. one phone photo per page, in page order.
  const [files, setFiles] = useState([])
  const [text, setText] = useState('')
  const [dragging, setDragging] = useState(false)
  const [pasting, setPasting] = useState(false)
  // Signed or not decides the path after the analysis: ask for changes, or dispute.
  const [signed, setSigned] = useState(null)

  const hasDoc = pasting ? text.trim().length > 50 : files.length > 0
  const canSubmit = hasDoc && signed !== null

  function submit(e) {
    e.preventDefault()
    if (!canSubmit) return
    onSubmit(pasting ? { text } : { files }, signed)
  }

  function onDrop(e) {
    e.preventDefault()
    setDragging(false)
    const dropped = [...(e.dataTransfer.files || [])]
    if (dropped.length) setFiles(dropped)
  }

  const countries = jurisdictions.length ? jurisdictions : [{ code: 'hu', name: 'Hungary', flag: '🇭🇺' }]

  return (
    <form className="upload-form" onSubmit={submit}>
      <h1>Check a contract</h1>
      <p className="lead">Upload your loan or other contract. We show the risky clauses and hidden costs in plain English, each backed by the law.</p>

      {error && <div className="alert risk" role="alert">{error}</div>}

      {!pasting && (
        <label
          className={`upload ${dragging ? 'drag' : ''} ${files.length ? 'has-file' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <input
            type="file"
            accept=".pdf,.txt,.md,application/pdf,text/plain,image/*"
            multiple
            onChange={(e) => setFiles([...(e.target.files || [])])}
          />
          {files.length ? (
            <>
              <strong className="u-title">{files.length === 1 ? files[0].name : `${files.length} files`}</strong>
              <span className="muted">
                {(files.reduce((n, f) => n + f.size, 0) / 1024).toFixed(0)} KB · click to change
              </span>
            </>
          ) : (
            <>
              <strong className="u-title">Drop your contract here, or click to choose</strong>
              <span className="muted">PDF, scan or phone photos (one per page), up to 15 MB each</span>
            </>
          )}
        </label>
      )}

      {pasting && (
        <textarea className="textarea"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste the contract text here…"
          rows={10}
          autoFocus
        />
      )}

      <fieldset className="signed-q">
        <legend>Have you signed this contract yet?</legend>
        <div className="seg">
          <label className={signed === false ? 'on' : ''}>
            <input type="radio" name="signed" checked={signed === false} onChange={() => setSigned(false)} />
            Not yet
          </label>
          <label className={signed === true ? 'on' : ''}>
            <input type="radio" name="signed" checked={signed === true} onChange={() => setSigned(true)} />
            Yes, I signed it
          </label>
        </div>
        <span className="small muted">
          {signed === false ? 'We will help you ask for changes before you sign.'
            : signed === true ? 'We will help you complain if something looks wrong.'
            : 'This decides your next steps after the analysis.'}
        </span>
      </fieldset>

      <button type="submit" className="btn upload-submit" disabled={!canSubmit}>
        Analyse contract
      </button>
      {hasDoc && signed === null && <p className="small muted upload-hint">Answer the question above to continue.</p>}

      <p className="price-line small">
        <strong>{plan('preview').name}</strong> · full report {plan('report').price} {plan('report').per}.{' '}
        <span className="muted">{pricing.pilotNote}</span>
      </p>

      <p className="upload-alt small">
        {pasting
          ? <button type="button" className="text-btn" onClick={() => { setPasting(false); setText('') }}>Upload a file instead</button>
          : <button type="button" className="text-btn" onClick={() => { setFiles([]); setPasting(true) }}>Paste the text instead</button>}
        <span aria-hidden="true"> · </span>
        <button type="button" className="text-btn" onClick={() => { setFiles([]); setText(demoContract); setPasting(true) }}>Try the demo contract</button>
      </p>

      <div className="upload-foot small muted">
        <label className="country">
          <span>Law:</span>
          <select className="select" value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Country (which law applies)">
            {countries.map((j) => (
              <option key={j.code} value={j.code}>{j.flag} {j.name}{j.status === 'pilot' ? ' (pilot)' : ''}</option>
            ))}
            <option disabled>More countries coming soon</option>
          </select>
        </label>
        <p className="privacy-note">🔒 We swap names, addresses, birth dates, ID and account numbers for aliases before the text reaches the AI, and you can check exactly what it received. We don't store your document.</p>
      </div>
    </form>
  )
}
