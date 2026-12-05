import { useEffect, useState } from 'react'

// Dispute cases live only in this browser (localStorage), never on the server.
const KEY = 'contractguard.cases.v1'
const DAY = 24 * 60 * 60 * 1000

export const DEADLINES = { bankReply: 30, pbt: 90 }

const load = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] }
}

export function useCases() {
  const [cases, setCases] = useState(load)
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(cases)) }, [cases])

  const create = ({ contractType, risks, country = 'hu', loanTerms = null }) => {
    const c = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      contractType,
      country,
      institution: '',
      risks,
      loanTerms,
      note: '',
      userNote: '',
      analysis: null,
      details: { name: '', address: '', contractNo: '' },
      stage: 'letter',
      letter: null,
      sentAt: null,
      reply: '',
      review: null,
      escalation: null,
      outcome: '',
      events: [{ at: new Date().toISOString(), text: `Dispute started with ${risks.length} disputed clause(s).` }],
    }
    setCases((cs) => [c, ...cs])
    return c.id
  }

  const update = (id, patch, eventText) =>
    setCases((cs) =>
      cs.map((c) => {
        if (c.id !== id) return c
        const next = { ...c, ...(typeof patch === 'function' ? patch(c) : patch) }
        if (eventText) next.events = [...c.events, { at: new Date().toISOString(), text: eventText }]
        return next
      }),
    )

  const remove = (id) => setCases((cs) => cs.filter((c) => c.id !== id))

  return { cases, create, update, remove }
}

export const addDays = (iso, days) => new Date(new Date(iso).getTime() + days * DAY)
export const daysLeft = (date) => Math.ceil((new Date(date).getTime() - Date.now()) / DAY)
export const fmtDate = (d) => new Date(d).toLocaleDateString('en-GB')
export const today = () => new Date().toISOString().slice(0, 10)

// Fills the letter's {{PLACEHOLDERS}} with data the user typed in; done only in the browser.
export function fillLetter(text, c) {
  const map = {
    NAME: c.details.name, ADDRESS: c.details.address, CONTRACT_NO: c.details.contractNo,
    INSTITUTION: c.institution, DATE: new Date().toLocaleDateString('hu-HU'),
  }
  return text.replace(/\{\{([^}]+)\}\}/g, (m, k) => map[k] || m)
}
