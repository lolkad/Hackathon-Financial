import { useState } from 'react'
import demoContract from '../demoContract.md?raw'

export default function UploadForm({ onSubmit, error, jurisdictions = [], country, setCountry }) {
  const [file, setFile] = useState(null)
  const [text, setText] = useState('')
  const [dragging, setDragging] = useState(false)

  const canSubmit = file || text.trim().length > 50

  function submit(e) {
    e.preventDefault()
    if (!canSubmit) return
    onSubmit(file ? { file } : { text })
  }

  function onDrop(e) {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files?.[0]
    if (f) setFile(f)
  }

  return (
    <form className="upload-form" onSubmit={submit}>
      <h1>Know what you're signing</h1>
      <p className="lead">
        Upload your loan or other contract and we'll show you, in plain English, the risky
        clauses, the hidden costs and what to ask before you sign. Every legal point is backed by
        the exact section of the law.
      </p>

      <label className="country">
        <span>Country (which law applies)</span>
        <select className="select" value={country} onChange={(e) => setCountry(e.target.value)}>
          {(jurisdictions.length ? jurisdictions : [{ code: 'hu', name: 'Hungary', flag: '🇭🇺' }]).map((j) => (
            <option key={j.code} value={j.code}>{j.flag} {j.name}{j.status === 'pilot' ? ' (pilot)' : ''}</option>
          ))}
          <option disabled>More countries coming soon</option>
        </select>
      </label>

      {error && <div className="alert risk" role="alert">{error}</div>}

      <label
        className={`upload ${dragging ? "drag" : ""} ${file ? 'has-file' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <input
          type="file"
          accept=".pdf,.txt,.md,application/pdf,text/plain"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />
        {file ? (
          <>
            <strong>{file.name}</strong>
            <span className="muted">{(file.size / 1024).toFixed(0)} KB · click to change</span>
          </>
        ) : (
          <>
            <strong>Drop your PDF here, or click to choose a file</strong>
            <span className="muted">PDF or text file, up to 10 MB</span>
          </>
        )}
      </label>

      {!file && (
        <>
          <div className="or">or paste the text</div>
          <textarea className="textarea"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Contract text…"
            rows={8}
          />
        </>
      )}

      <div className="actions">
        <button type="submit" className="btn" disabled={!canSubmit}>
          Analyse contract
        </button>
        <button
          type="button"
          className="btn ghost"
          onClick={() => { setFile(null); setText(demoContract) }}
        >
          Load demo contract
        </button>
      </div>

      <p className="privacy-note">
        🔒 Names, addresses and ID numbers are replaced with aliases before anything reaches the AI.
        We don't store your document.
      </p>
    </form>
  )
}
