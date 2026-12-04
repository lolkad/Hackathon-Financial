import { useEffect, useState } from 'react'

const STEPS = [
  { at: 0, label: 'Reading the text' },
  { at: 2, label: 'Replacing personal data with aliases' },
  { at: 4, label: 'Analysing the contract with AI' },
  { at: 40, label: 'Ranking the risks' },
]
const EXPECTED = 55 // seconds, measured on the VPS

export default function Loading() {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [])
  const current = STEPS.filter((s) => seconds >= s.at).length - 1
  const pct = Math.min(95, (seconds / EXPECTED) * 100)

  return (
    <div className="loading" role="status" aria-live="polite">
      <div className="spinner" />
      <h2>Analysing your contract…</h2>
      <p className="muted">This usually takes about a minute. {seconds} s</p>
      <div className="progress"><div style={{ width: `${pct}%` }} /></div>
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s.label} className={i < current ? 'done' : i === current ? 'active' : ''}>
            {s.label}
          </li>
        ))}
      </ol>
    </div>
  )
}
