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
  // Imported cases replace those with the same id and are added otherwise.
  const merge = (incoming) => setCases((cs) => [...incoming, ...cs.filter((c) => !incoming.some((i) => i.id === c.id))])
  const clear = () => setCases([])

  return { cases, create, update, remove, merge, clear }
}

// ---- Backup file: the cases encrypted with a password (AES-GCM, key from PBKDF2), all in the browser.
// Without the password the file is unreadable, so it can be kept in cloud storage or moved by email.
const FORMAT = 'unscrewer-cases'
const ITERATIONS = 310000
const b64 = (buf) => {
  // Chunked: spreading a large array into fromCharCode overflows the call stack.
  const bytes = new Uint8Array(buf)
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
const unb64 = (s) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0))

async function keyFrom(password, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export async function exportCases(cases, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(password, salt), new TextEncoder().encode(JSON.stringify(cases)))
  const file = { format: FORMAT, version: 1, exportedAt: new Date().toISOString(), count: cases.length, kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS, salt: b64(salt) }, cipher: { name: 'AES-GCM', iv: b64(iv) }, data: b64(data) }
  return new Blob([JSON.stringify(file)], { type: 'application/json' })
}

export async function importCases(text, password) {
  let file
  try { file = JSON.parse(text) } catch { throw new Error('This is not a dispute backup file.') }
  if (file.format !== FORMAT || file.version !== 1) throw new Error('This is not a dispute backup file.')
  try {
    const key = await keyFrom(password, unb64(file.kdf.salt))
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(file.cipher.iv) }, key, unb64(file.data))
    return JSON.parse(new TextDecoder().decode(plain))
  } catch {
    throw new Error('Wrong password, or the file is damaged.')
  }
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
