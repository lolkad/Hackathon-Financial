// All landing page copy. Ported word for word from docs/landing/index.html.
// Voice rules: never say "safe", "illegal" or "you should sign"; say "flag", "look at", "ask".
// Example/demo content below is written for the page, it is NOT a real contract or real customer data.
// To add Hungarian, fill landing.hu.js with the same keys (it can override any section).

export default {
  nav: {
    label: 'Main',
    links: [
      { href: '#how', text: 'How it works' },
      { href: '#cost', text: 'Cost check' },
      { href: '#prices', text: 'Prices' },
      { href: '#trust', text: 'Privacy' },
      { href: '#faq', text: 'FAQ' },
    ],
    cta: 'Try it now',
    langLabel: 'Language',
    skip: 'Skip to content',
  },
  hero: {
    pill: 'Piloting in Hungary',
    title: 'Understand your financial documents,',
    titleMark: 'in plain English.',
    lead: 'Upload the document. Unscrewer highlights the risky clauses, backs each one with a word-for-word quote from Hungarian law, and calculates the fees and the hidden and real costs.',
    cta: 'Try it now',
    secondary: 'See an example',
    fineBold: 'No login needed.',
    fine: ' Works with loan, employment, insurance and service contracts, claims, fines and more. Not legal advice.',
    docLabel: 'Example contract with highlighted clauses',
    docTop: ['Loan agreement', 'Demo loan'],
    clauses: [
      { num: '4.1', text: 'The Borrower repays the loan in monthly instalments.' },
      { num: '4.2', text: 'The Lender may change interest and fees at any time by written notice.', hl: true },
      { num: '4.3', text: 'Reminders are sent by post or electronic means.' },
      { num: '4.4', text: 'A fee of 3% of the total loan amount applies for each month of delay.', hl: true, late: true },
    ],
    eg: 'Illustrative text written for this page. Figures below are from our demo loan.',
    noteTitle: 'Cost check, demo loan',
    note: 'Real THM 53.7% against a 29.5% legal cap. That is 726,592 HUF over the legal maximum.',
    proof: [
      'Risky clauses highlighted in your contract',
      'Every flag backed by a verified quote from Hungarian law',
      'The real cost worked out, including the real THM for loans',
      'Guided dispute case, from complaint letter to the authority',
    ],
  },
  how: {
    eyebrow: 'How it works',
    title: 'From a contract you cannot read to a clear next step.',
    steps: [
      {
        title: 'Upload your document',
        text: 'Drop in a contract or a letter: a loan, employment, insurance or service contract, a claim, a fine and more. Your name and details are swapped for aliases before anything reaches the AI.',
        chips: ['PDF', 'Photo', 'Text'],
      },
      {
        title: 'See what is risky',
        text: 'The AI flags risky clauses in plain English. Each flag is highlighted in your contract and backed by a verified quote from Hungarian law. Fees and hidden costs are calculated too, including the real THM for loans.',
      },
      {
        title: 'Act on it',
        text: "If something looks wrong, open a dispute case. Unscrewer guides you from complaint letter to the other side's reply, and on to the right authority if needed, such as the PBT or the MNB for financial disputes.",
      },
    ],
  },
  explorer: {
    eyebrow: 'Contract analysis',
    title: 'Every flag shows what it means and what the law says.',
    lead: 'Select a highlighted clause. These are example clauses written for this page, not a real contract.',
    listLabel: 'Example clauses',
    docTop: ['Loan agreement', 'Example'],
    lawLabel: 'Law',
    // Placeholder only. Never put a statute quote here: only verified word-for-word quotes are allowed (product rule).
    lawText: 'In the app, the relevant statute quote appears here, verified word for word.',
    askLabel: 'Ask',
    clauses: [
      {
        tab: 'Clause 4.2 · Changes',
        text: 'The Lender may change interest and fees at any time by written notice.',
        flag: 'One-sided change',
        title: 'The bank can change your interest and fees whenever it wants.',
        why: 'Your costs could rise after you sign, without your agreement. The terms you compared when choosing the loan may not stay the same.',
        calc: ['Example: a rise of 2 points on a 2,000,000 HUF loan adds roughly ', '40,000 HUF', ' a year in interest.'],
        ask: 'Under which conditions can you change the rate, and can I leave without penalty if you do?',
      },
      {
        tab: 'Clause 6.2 · Late payment',
        text: 'A fee of 3% of the total loan amount applies for each month of delay.',
        flag: 'Penalty on the whole loan',
        title: 'The late fee is 3% of the full loan, every month.',
        why: 'The fee is not based on the late instalment but on the total amount borrowed, so a small delay costs a lot.',
        calc: ['Example: on a 2,000,000 HUF loan, ', '60,000 HUF', ' for each month of delay.'],
        ask: 'Why is the fee based on the total loan and not on the overdue amount?',
      },
      {
        tab: 'Clause 7.1 · Collection',
        text: 'The Borrower pays 40,000 HUF for each reminder letter sent by the Lender.',
        flag: 'Hidden collection cost',
        title: 'Every reminder letter costs you 40,000 HUF.',
        why: 'A flat charge per letter can add up quickly and may be far above the real cost of sending it.',
        calc: ['Example: three reminder letters add up to ', '120,000 HUF', '.'],
        ask: 'What is the actual cost of a letter, and how many can you charge for?',
      },
    ],
  },
  cost: {
    eyebrow: 'Cost check',
    title: "The real cost, recalculated from the contract's own numbers.",
    lead: 'Banks quote one rate. For loans, Unscrewer works out the real annual percentage rate (THM) from the amounts, fees and payments in your contract, and compares it with the legal cap.',
    fine: 'Figures shown are from our demo loan, not a real customer.',
    card: 'Demo loan',
    // Golden demo-loan numbers. Cap bar width = cap / real THM (29.5 / 53.7 = 54.9%).
    realThm: 53.7,
    capThm: 29.5,
    excess: '726,592 HUF',
    barsLabel: 'Real THM 53.7 percent compared with the legal cap of 29.5 percent',
    realLabel: 'Real THM',
    capLabel: 'Legal cap',
    excessNote: 'over the legal maximum on this demo loan',
  },
  dispute: {
    eyebrow: 'Dispute case',
    title: 'When something is wrong, you do not have to figure out the next move alone.',
    steps: [
      { title: 'Complaint letter', text: 'Start your case with a complaint to the other side.' },
      { title: 'Their reply', text: "Add the reply. Unscrewer compares both sides' arguments." },
      { title: 'PBT or MNB', text: 'Escalate to the right authority, such as the Financial Arbitration Board (PBT) or the MNB for financial disputes.' },
      { title: 'Next step', text: 'Get a recommended next step based on where your case stands.' },
    ],
  },
  // Plans and amounts live in content/pricing.js (placeholder prices, shared with the app).
  prices: {
    eyebrow: 'Prices',
    title: 'Free to look. A flat price when you need more.',
    planned: 'Planned',
  },
  trust: {
    eyebrow: 'Trust and privacy',
    title: 'Built to keep your data yours.',
    // icon: key into the inline SVG set in Trust.jsx
    rules: [
      { icon: 'person', title: 'Aliases before AI', text: 'Personal data is swapped for aliases before anything reaches the AI.' },
      { icon: 'lock', title: 'Stored in your browser', text: 'Your cases are stored only in your browser.' },
      { icon: 'shield', title: 'Not legal advice', text: 'Unscrewer explains and flags. For high stakes, get free legal help. It can miss things, so read the whole contract too.' },
    ],
    promiseEyebrow: 'One promise',
    never: '“This contract is fine.”',
    instead: '“Here is what to look at.”',
    promise: 'Unscrewer never says a contract is safe or tells you whether to sign. It shows what stands out and why, and the decision stays with you.',
  },
  who: {
    eyebrow: 'Who it is for',
    title: 'For people who have to work it out alone.',
    items: [
      { title: 'About to sign', text: 'Check a contract before you sign and see the real cost first.' },
      { title: 'Already signed', text: 'Check whether what you were charged matches the law.' },
      { title: 'In a dispute', text: 'Build your case and know what to do after the other side replies.' },
    ],
  },
  faq: {
    eyebrow: 'FAQ',
    title: 'Questions people ask first.',
    items: [
      { q: 'Which documents does it cover?', a: 'Contracts such as loan, employment, insurance and service contracts, and documents such as claims and fines. Hungary is the pilot, so the analysis follows Hungarian law.' },
      { q: 'Is this legal advice?', a: 'No. Unscrewer gives general information and highlights what to look at. It never says a contract is safe.' },
      { q: 'Where do the legal quotes come from?', a: 'The AI looks up the official Hungarian statutes, and each quote shown is checked word for word against the source.' },
      { q: 'What happens to my documents and data?', a: 'Personal data is replaced with aliases before it reaches the AI, and your cases are stored only in your browser.' },
      { q: 'Can I use it today?', a: 'A prototype is running for our team, with no login yet. Public access is not open.' },
      // The guess tag marks content the team has not confirmed. Remove it only when someone confirms the plan.
      { q: 'Is it available in Hungarian?', a: 'The first version is in English. Hungarian is planned.', guess: 'Guess: language plan' },
      { q: 'What if it gets something wrong?', a: 'It can. Every flag points to the text it came from so you can check it yourself. For anything with a deadline or a lot of money at stake, ask for free legal help.' },
    ],
  },
  final: {
    title: 'Find out what your document really says and costs.',
    lead: 'Upload the document and see the risky clauses and the real cost.',
    cta: 'Try it now',
    fine: 'Prototype for the team, no login yet. It may be unavailable at times.',
  },
  footer: 'Unscrewer gives general information, not legal advice. Hackathon project, piloting in Hungary.',
}
