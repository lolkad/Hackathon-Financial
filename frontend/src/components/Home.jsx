import { useState } from 'react'
import '../home.css'

const CLAUSES = [
  {
    label: 'Clause 4.2 · Changes',
    text: 'The Lender may change interest and fees at any time by written notice.',
    flag: 'One-sided change',
    title: 'The bank can change your interest and fees whenever it wants.',
    why: 'Your costs could rise after you sign, without your agreement. The terms you compared when choosing the loan may not stay the same.',
    calc: <>Example: a rise of 2 points on a 2,000,000 HUF loan adds roughly <b>40,000 HUF</b> a year in interest.</>,
    ask: 'Under which conditions can you change the rate, and can I leave without penalty if you do?',
  },
  {
    label: 'Clause 6.2 · Late payment',
    text: 'A fee of 3% of the total loan amount applies for each month of delay.',
    flag: 'Penalty on the whole loan',
    title: 'The late fee is 3% of the full loan, every month.',
    why: 'The fee is not based on the late instalment but on the total amount borrowed, so a small delay costs a lot.',
    calc: <>Example: on a 2,000,000 HUF loan, <b>60,000 HUF</b> for each month of delay.</>,
    ask: 'Why is the fee based on the total loan and not on the overdue amount?',
  },
  {
    label: 'Clause 7.1 · Collection',
    text: 'The Borrower pays 40,000 HUF for each reminder letter sent by the Lender.',
    flag: 'Hidden collection cost',
    title: 'Every reminder letter costs you 40,000 HUF.',
    why: 'A flat charge per letter can add up quickly and may be far above the real cost of sending it.',
    calc: <>Example: three reminder letters add up to <b>120,000 HUF</b>.</>,
    ask: 'What is the actual cost of a letter, and how many can you charge for?',
  },
]

const FAQ = [
  ['Which contracts does it cover?', 'Consumer loans and credit agreements. Hungary is the pilot, so the analysis follows Hungarian law.'],
  ['Is this legal advice?', 'No. ContractGuard gives general information and highlights what to look at. It never says a contract is safe.'],
  ['Where do the legal quotes come from?', 'The AI looks up the Hungarian statutes, and each quote shown is checked word for word against the source.'],
  ['What happens to my documents and data?', 'Personal data is replaced with aliases before it reaches the AI, and your dispute cases are stored only in your browser.'],
  ['Can I use it today?', 'A prototype is running for our team, with no login yet. Public access is not open.'],
  ['What if it gets something wrong?', 'It can. Every flag points to the text it came from so you can check it yourself. For anything with a deadline or a lot of money at stake, ask for free legal help.'],
]

function Logo() {
  return <><i className="h-logo-mark" aria-hidden="true" />ContractGuard</>
}

function Explorer() {
  const [sel, setSel] = useState(0)
  const c = CLAUSES[sel]
  const onKey = (e, i) => {
    const k = e.key
    if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(k)) return
    e.preventDefault()
    const n = (i + (k === 'ArrowDown' || k === 'ArrowRight' ? 1 : -1) + CLAUSES.length) % CLAUSES.length
    setSel(n)
    document.getElementById('h-clause-' + n)?.focus()
  }
  return (
    <div className="h-explorer">
      <div className="h-paper h-doc" role="tablist" aria-label="Example clauses">
        <div className="h-top"><span>Loan agreement</span><span>Example</span></div>
        {CLAUSES.map((cl, i) => (
          <button key={i} id={'h-clause-' + i} className="h-clause" role="tab" aria-selected={i === sel}
            aria-controls="h-panel" tabIndex={i === sel ? 0 : -1} onClick={() => setSel(i)} onKeyDown={(e) => onKey(e, i)}>
            <b>{cl.label}</b><span className="t">{cl.text}</span>
          </button>
        ))}
      </div>
      <aside className="h-paper h-panel" id="h-panel" role="tabpanel" aria-labelledby={'h-clause-' + sel} aria-live="polite" tabIndex={0}>
        <span className="h-flag">{c.flag}</span>
        <h3>{c.title}</h3>
        <p className="why">{c.why}</p>
        <div className="h-calc">{c.calc}</div>
        <div className="h-src"><b>Law</b>In the app, the relevant statute quote appears here, verified word for word.</div>
        <div className="h-ask"><b>Ask</b>{c.ask}</div>
      </aside>
    </div>
  )
}

export default function Home({ onAnalyze, onCalc, onCases, openCount = 0 }) {
  return (
    <div className="home">
      <nav className="h-nav" aria-label="Main">
        <div className="h-wrap h-navrow">
          <a className="h-logo" href="#top"><Logo /></a>
          <div className="h-links">
            <a href="#how">How it works</a><a href="#cost">Cost check</a><a href="#dispute">Disputes</a>
            <a href="#trust">Privacy</a><a href="#faq">FAQ</a>
            {openCount > 0 && <button className="h-link-btn" onClick={onCases}>My disputes ({openCount})</button>}
            <button className="h-btn sm" onClick={onAnalyze}>Check a contract</button>
          </div>
        </div>
      </nav>

      <header className="h-hero" id="top">
        <div className="h-wrap h-hero-grid">
          <div className="h-hero-copy">
            <span className="h-pill"><b />For consumer loans in Hungary</span>
            <h1>Check your loan against the law, <span className="h-mk">in plain English.</span></h1>
            <p className="h-lead">Upload your loan contract. ContractGuard highlights the risky clauses, backs each one with a word-for-word quote from Hungarian law, and recalculates what the loan really costs.</p>
            <div className="h-cta-row">
              <button className="h-btn" onClick={onAnalyze}>Check my contract</button>
              <button className="h-btn ghost" onClick={onCalc}>Loan cost check</button>
              <a className="h-btn ghost" href="#see">See an example</a>
            </div>
            <p className="h-fine"><b>No login needed.</b> No lawyer needed. Not legal advice.</p>
          </div>
          <div className="h-hero-visual">
            <div className="h-paper h-doc" aria-label="Example loan contract with highlighted clauses">
              <div className="h-top"><span>Loan agreement</span><span>Demo loan</span></div>
              <p className="dim">4.1 The Borrower repays the loan in monthly instalments.</p>
              <p>4.2 <span className="h-hl">The Lender may change interest and fees at any time by written notice.</span></p>
              <p className="dim">4.3 Reminders are sent by post or electronic means.</p>
              <p>4.4 <span className="h-hl b">A fee of 3% of the total loan amount applies for each month of delay.</span></p>
              <p className="h-eg">Illustrative text. Figures below are from our demo loan.</p>
            </div>
            <div className="h-note"><b>Cost check, demo loan</b>Real THM 53.7% against a 29.5% legal cap. That is 726,592 HUF over the legal maximum.</div>
          </div>
          <div className="h-proof">
            <div>Risky clauses highlighted in your contract</div>
            <div>Every flag backed by a verified quote from Hungarian law</div>
            <div>Real THM recalculated from your numbers</div>
            <div>Guided dispute case, from complaint to PBT or MNB</div>
          </div>
        </div>
      </header>

      <section id="how" className="h-sec">
        <div className="h-wrap">
          <div className="h-head"><span className="h-eyebrow">How it works</span><h2>From a contract you cannot read to a clear next step.</h2></div>
          <div className="h-steps">
            <div className="h-step"><h3>Upload your loan contract</h3><p>Drop in the contract for your consumer loan or credit agreement. Your name and details are swapped for aliases before anything reaches the AI.</p><div className="h-formats"><span>PDF</span><span>Text</span></div></div>
            <div className="h-step"><h3>See what is risky</h3><p>The AI flags risky clauses in plain English. Each flag is highlighted in your contract and backed by a verified quote from Hungarian law. The real THM is recalculated from your numbers.</p></div>
            <div className="h-step"><h3>Act on it</h3><p>If something looks wrong, open a dispute case. ContractGuard guides you from complaint letter to the bank's reply, and on to the PBT or the MNB if needed.</p></div>
          </div>
        </div>
      </section>

      <section className="h-sec h-explore" id="see">
        <div className="h-wrap">
          <div className="h-head"><span className="h-eyebrow">Contract analysis</span><h2>Every flag shows what it means and what the law says.</h2><p className="h-lead">Select a highlighted clause. These are example clauses, not a real contract.</p></div>
          <Explorer />
          <div className="h-cta-row" style={{ marginTop: 28 }}>
            <button className="h-btn" onClick={onAnalyze}>Analyse my contract</button>
          </div>
        </div>
      </section>

      <section className="h-sec" id="cost">
        <div className="h-wrap h-cost">
          <div className="h-head" style={{ margin: 0 }}>
            <span className="h-eyebrow">Loan cost check</span>
            <h2>The real cost, recalculated from the contract's own numbers.</h2>
            <p className="h-lead">Banks quote one rate. ContractGuard works out the real annual percentage rate (THM) from the amounts, fees and payments in your contract, and compares it with the legal cap.</p>
            <div className="h-cta-row"><button className="h-btn" onClick={onCalc}>Open the loan cost check</button></div>
            <p className="h-fine">Figures shown are from our demo loan, not a real customer.</p>
          </div>
          <div className="h-paper h-card">
            <span className="h-eyebrow">Demo loan</span>
            <div className="h-bars" role="img" aria-label="Real THM 53.7 percent compared with the legal cap of 29.5 percent">
              <div className="h-bar"><span>Real THM</span><div className="track"><div className="fill" style={{ width: '100%' }} /></div><b>53.7%</b></div>
              <div className="h-bar"><span>Legal cap</span><div className="track"><div className="fill cap" style={{ width: '54.9%' }} /></div><b>29.5%</b></div>
            </div>
            <div><p className="h-big">726,592 HUF</p><p className="h-fine">over the legal maximum on this demo loan</p></div>
          </div>
        </div>
      </section>

      <section className="h-sec" id="dispute" style={{ paddingTop: 0 }}>
        <div className="h-wrap">
          <div className="h-head"><span className="h-eyebrow">Dispute case</span><h2>When something is wrong, you do not have to figure out the next move alone.</h2></div>
          <ol className="h-flow">
            <li><h3>Complaint letter</h3><p>Start your case with a complaint to the bank.</p></li>
            <li><h3>Bank's reply</h3><p>Add the reply. ContractGuard compares both sides' arguments.</p></li>
            <li><h3>PBT or MNB</h3><p>Escalate to the Financial Arbitration Board (PBT) or the MNB.</p></li>
            <li><h3>Next step</h3><p>Get a recommended next step based on where your case stands.</p></li>
          </ol>
          <div className="h-cta-row" style={{ marginTop: 28 }}>
            <button className="h-btn ghost" onClick={onCases}>{openCount > 0 ? `Open my disputes (${openCount})` : 'My disputes'}</button>
          </div>
        </div>
      </section>

      <section className="h-sec" id="trust">
        <div className="h-wrap h-trust">
          <div>
            <div className="h-head" style={{ marginBottom: 30 }}><span className="h-eyebrow">Trust and privacy</span><h2>Built to keep your data yours.</h2></div>
            <div className="h-rules">
              <div className="h-rule"><i><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></svg></i><div><h3>Aliases before AI</h3><p>Personal data is swapped for aliases before anything reaches the AI.</p></div></div>
              <div className="h-rule"><i><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg></i><div><h3>Stored in your browser</h3><p>Your dispute cases are stored only in your browser.</p></div></div>
              <div className="h-rule"><i><svg viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6l-8-3z" /></svg></i><div><h3>Not legal advice</h3><p>ContractGuard explains and flags. For high stakes, get free legal help. It can miss things, so read the whole contract too.</p></div></div>
            </div>
          </div>
          <div className="h-never">
            <span className="h-eyebrow on-ink">One promise</span>
            <p className="q"><s>“This loan is fine.”</s></p>
            <p className="q">“Here is what to look at.”</p>
            <p>ContractGuard never says a contract is safe or tells you whether to sign. It shows what stands out and why, and the decision stays with you.</p>
          </div>
        </div>
      </section>

      <section className="h-sec" style={{ paddingTop: 0 }}>
        <div className="h-wrap">
          <div className="h-head"><span className="h-eyebrow">Who it is for</span><h2>For borrowers who have to work it out alone.</h2></div>
          <div className="h-who">
            <div className="h-person"><h3>Thinking of borrowing</h3><p>Check the contract before you sign and see the real cost first.</p></div>
            <div className="h-person"><h3>Already in a loan</h3><p>Check whether what you were charged matches the law.</p></div>
            <div className="h-person"><h3>In a dispute with the bank</h3><p>Build your case and know what to do after the bank replies.</p></div>
          </div>
        </div>
      </section>

      <section className="h-sec" id="faq">
        <div className="h-wrap">
          <div className="h-head"><span className="h-eyebrow">FAQ</span><h2>Questions people ask first.</h2></div>
          <div className="h-faq">
            {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
          </div>
        </div>
      </section>

      <section className="h-sec" style={{ paddingTop: 0 }}>
        <div className="h-wrap">
          <div className="h-final">
            <h2>Find out what your loan really costs.</h2>
            <p className="sub">Upload the contract and see the risky clauses and the real THM.</p>
            <button className="h-btn" onClick={onAnalyze}>Check my contract</button>
            <p className="h-fine">Prototype for the team, no login yet. It may be unavailable at times.</p>
          </div>
        </div>
      </section>

      <footer className="h-footer">
        <div className="h-wrap">
          <a className="h-logo" href="#top"><Logo /></a>
          <p>ContractGuard gives general information, not legal advice. Hackathon project, piloting in Hungary.</p>
        </div>
      </footer>
    </div>
  )
}
