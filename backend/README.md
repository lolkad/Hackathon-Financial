# Contract analyser – backend

The app speaks English. Hungary is the pilot jurisdiction: Hungarian contracts and Hungarian law; quotes stay in the contract's original language.

Node.js + Express. Upload a contract (PDF or text), get back a structured analysis from Claude.

## Run
```bash
cp .env.example .env      # put ANTHROPIC_API_KEY in .env, or leave empty for demo mode
npm install
npm start                 # http://localhost:3001
npm run test:demo         # in a second terminal: sends the demo contract, checks every quote is found
```
Node 20+ recommended (works on 18.17+).

## API
- `GET /api/health` → `{ ok, demoMode }`
- `POST /api/analyze`
  - multipart form, field `file` (PDF, .txt, .md, max 10 MB), **or**
  - JSON `{ "text": "..." }`
  - optional field `names`: extra names to hide, comma-separated
  - → `{ text, analysis, privacy }`. `analysis` follows `src/schema.js` (same as step1/schema.json). `analysis._source` is `"ai"` or `"demo"`.
  - Errors: `{ error }` in English, status 413/415/422/429/502.

For the frontend: highlight each `analysis.risks[i].quote` inside `text` (exact substring match), colour by `severity`.

## Countries and laws (RAG)
Everything country-specific is in `src/jurisdictions/<code>/index.js` (Hungary: `hu`): which laws to index, deadlines, help links, personal-data patterns, extra search terms and prompt notes. To add a country, copy the folder and register it in `src/jurisdictions/index.js`.

Law texts: `npm run ingest -- hu` downloads the statutes listed in the country file from njt.jog.gov.hu, splits them into sections and writes `laws/hu/corpus.json` (raw HTML kept in `laws/hu/raw/`). It prints how many sections it found and warns if an expected one (e.g. Fhtv. 24. §) is missing. Limitation found on the first real run: njt.jog.gov.hu gives visitors who are not logged in only the first part of very long laws (Ptk. stopped at 4:69. §, Hpt. at 152. §). For those, save the official text as plain text in `laws/hu/manual/ptk.txt` / `hpt.txt` (copied from njt while logged in, or from the official PDF) and run the ingest again; it uses the manual file instead of the download. Any expected section still missing is filled from the seed set and marked `kind: "seed"` on that section, and the app labels it as development text.

Until the first ingest runs, `laws/hu/corpus.seed.json` is used: a small hand-written development set, NOT official text; the app labels it as such.

How a finding gets its legal proof:
1. The contract (already aliased) is split into paragraphs; each paragraph plus the country's topic terms is a search query.
2. `src/rag/bm25.js` (in-memory BM25, no database or extra service) returns the best law sections; up to 14 go into the prompt as numbered `<legal_sources>`.
3. The AI must back each risk with `legal_basis: [{ source_id, quote }]`, quoting the passage exactly, and may not state legal limits from memory.
4. The server checks every quote word for word against the law text (`verifyCitations`). Anything that does not match is dropped and counted in `analysis._citations.rejected`. Each surviving item carries `ref`, `law`, `quote`, `url` and the full `sectionText`.
The complaint letter and the reply review use the same retrieval and checking.

`GET /api/jurisdictions` → countries, laws, deadlines, help links and the corpus status. `POST /api/analyze` also takes `country` (default `hu`) and returns `meta` (country, corpus kind, passages used).

## Dispute case endpoints
- `POST /api/complaint` `{ contractType, risks, note, country }` → `{ subject, subject_en, body, body_en }`: the letter to send in Hungarian (it goes to a Hungarian institution) plus an English translation, with `{{NAME}}`, `{{ADDRESS}}`, `{{CONTRACT_NO}}`, `{{INSTITUTION}}`, `{{DATE}}` placeholders; the frontend fills them in locally.
- `POST /api/review-reply` `{ risks, reply, daysSinceSent, country }` → `{ summary, outcome, unanswered_points, outcome (accepted|partial|rejected|unclear), recommended_next (close|pbt|mnb|new_complaint), explanation, next_steps }`.
- `POST /api/dispute-analysis` `{ case, country }` → `{ summary, where_you_stand, overall_strength, issues[{ risk_id, status (conceded|disputed|not_answered), your_argument, bank_argument, bank_argument_source (stated|likely), counter, strength, evidence, legal_basis }], settlement, recommended_path, path_reason, next_steps, watch_out, state, figures }`. Weighs both parties' positions at the case's current point on the life path. `case` is the browser's dispute case (clauses, letter, the bank's reply, events, escalation, optional `userNote`, `loanTerms`). Deadlines and loan figures are computed by the server, not the AI; personal data is aliased before the call; each issue's quotes are checked word for word. When the loan calculator finds a breached legal cap (THM, late interest, prepayment fee), that law section (from `jurisdictions/<code>` `lending.*.sectionId`) is always given to the AI and added to the matching issue with a verbatim quote, so cap issues always cite the right section.
Both alias personal data before the AI call (effort `low`, faster) and have demo-mode answers. Deadlines come from the country file (Hungary: 30 days for the bank, Hpt. 288. §; 90 days for the arbitration board). Both also return a verified `legal_basis`.

## Loan cost calculator
`POST /api/loan-calc` `{ principal, termMonths, monthlyPayment, upfrontFees, monthlyFees, monthlyInsurance, nominalRate, statedThm, lateInterestRate, prepaymentFeePct, country }` → real THM (EU APR formula from the money actually received and paid, incl. mandatory fees), total cost, hidden fees, what the same money would cost at the legal maximum THM, and pass/fail checks against the caps, each with its law section from the corpus. Plain maths in `src/calc/loan.js`, no AI, instant. The caps and the central bank base rate are in the country file (`lending`; Hungary: base rate 5.5% from the MNB decision of 17 Nov 2026, THM cap = base + 24 points, Fhtv. 17/A). Update the base rate when the MNB changes it.
`/api/analyze` also returns `analysis.loan_terms` (the numbers as written in the contract) so the frontend can open the calculator prefilled.

## Demo mode
No API key, or `DEMO_MODE=1` → returns `src/sample-response.json` instantly. Use `DEMO_MODE=1` as the backup during the live demo.

## AI call
`src/analyze.js`: Claude (`claude-opus-5-5`, effort `medium`) with structured outputs, so the reply always matches the schema. Server-side refusal fallback is on (`fallbacks: "default"`). Uploaded files are kept in memory only, never written to disk.

## Privacy: aliases (step 3)
`src/pseudonymize.js` replaces personal data with aliases before the AI call: `[PERSON_1]`, `[ADDRESS_1]`, `[TAX_ID_1]`, `[SOCIAL_SECURITY_NO_1]`, `[ID_CARD_1]`, `[PHONE_1]`, `[EMAIL_1]`, `[BANK_ACCOUNT_1]`, `[IBAN_1]`, `[DATE_OF_BIRTH_1]`. The same value always gets the same alias. The AI's answer is mapped back, so the user sees the real names; the mapping exists only in memory for that one request.
Names are found after labels like `Adós:`, `Bérlő:`, `Kezes:` (companies with Zrt/Kft/Bank are skipped), plus any `names` sent by the frontend.
`privacy.replaced` lists how many of each type were hidden; `privacy.aiSawText` is the exact text the AI received (nice to show in the demo).

Scanned PDFs (no text layer) are rejected for now.
