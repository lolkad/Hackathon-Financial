import { useState } from 'react'
import demoContract from '../demoContract.md?raw'

export default function UploadForm({ onSubmit, error, jurisdictions = [], country, setCountry }) {
  // Several files are allowed: e.g. one phone photo per page, in page order.
  const [files, setFiles] = useState([])
  const [text, setText] = useState('')
  const [dragging, setDragging] = useState(false)

  const canSubmit = files.length > 0 || text.trim().length > 50

  function submit(e) {
    e.preventDefault()
    if (!canSubmit) return
    onSubmit(files.length ? { files } : { text })
  }

  function onDrop(e) {
    e.preventDefault()
    setDragging(false)
    const dropped = [...(e.dataTransfer.files || [])]
    if (dropped.length) setFiles(dropped)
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
        className={`upload ${dragging ? "drag" : ""} ${files.length ? 'has-file' : ''}`}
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
            <strong>{files.length === 1 ? files[0].name : `${files.length} files`}</strong>
            <span className="muted">
              {(files.reduce((n, f) => n + f.size, 0) / 1024).toFixed(0)} KB · click to change
            </span>
          </>
        ) : (
          <>
            <strong>Drop your PDF or photos here, or click to choose</strong>
            <span className="muted">PDF, phone photo or scan (one photo per page), up to 15 MB each</span>
          </>
        )}
      </label>

      {!files.length && (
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
          onClick={() => { setFiles([]); setText(demoContract) }}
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
