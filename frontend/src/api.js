const BASE = import.meta.env.VITE_API_URL || ''

// Sends files (PDF, photos, text) or plain text to the backend. Returns { text, extraction, analysis, privacy, meta }.
export async function analyze({ files = [], file, text, names, country }) {
  if (file) files = [file]
  let res
  if (files.length) {
    const form = new FormData()
    for (const f of files) form.append('files', f)
    if (names) form.append('names', names)
    if (country) form.append('country', country)
    res = await fetch(`${BASE}/api/analyze`, { method: 'POST', body: form })
  } else {
    res = await fetch(`${BASE}/api/analyze`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, names, country }),
    })
  }
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error || `Something went wrong (${res.status}).`)
  return body
}

async function post(path, payload) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error || `Something went wrong (${res.status}).`)
  return body
}

// Text from PDFs, scans or photos (OCR on the server, no AI) -> { text, extraction }
export async function extractText(files, country) {
  const form = new FormData()
  for (const f of files) form.append('files', f)
  if (country) form.append('country', country)
  const res = await fetch(`${BASE}/api/extract`, { method: 'POST', body: form })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error || `Something went wrong (${res.status}).`)
  return body
}

// Dispute timeline: deadlines with legal source and assumptions, rule-based next step (no AI, instant)
export const caseTimeline = (payload) => post('/api/case-timeline', payload)

// Dispute case: AI complaint letter draft -> { subject, body } with {{PLACEHOLDERS}}
export const draftComplaint = (payload) => post('/api/complaint', payload)
// Dispute case: AI review of the bank's reply
export const reviewReply = (payload) => post('/api/review-reply', payload)

// Dispute analysis: both parties' positions, built on the case's life path
export const analyzeDispute = (payload) => post('/api/dispute-analysis', payload)

// Supported countries with their laws, deadlines, help links and law corpus status.
export async function getJurisdictions() {
  const res = await fetch(`${BASE}/api/jurisdictions`)
  if (!res.ok) throw new Error('Could not load the list of countries.')
  return res.json()
}

// Loan cost calculator (plain maths on the server, instant)
export const loanCalc = (payload) => post('/api/loan-calc', payload)
