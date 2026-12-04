const BASE = import.meta.env.VITE_API_URL || ''

// Sends a file or plain text to the backend. Returns { text, analysis, privacy }.
export async function analyze({ file, text, names, country }) {
  let res
  if (file) {
    const form = new FormData()
    form.append('file', file)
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
