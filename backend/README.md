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
  - multipart form: field `file` (one file) and/or `files` (several, in page order, e.g. one phone photo per page). PDF, JPG/PNG/WebP/TIFF/BMP photo or scan, .txt, .md; max 15 MB each, 10 files, 15 OCR pages per request; **or**
  - JSON `{ "text": "..." }`
  - optional field `names`: extra names to hide, comma-separated; `country` (default `hu`)
  - → `{ text, extraction, analysis, privacy, meta }`. `analysis` follows `src/schema.js` (same as step1/schema.json). `analysis._source` is `"ai"` or `"demo"`. `extraction` is `null` for JSON text, see below for files.
  - Errors: `{ error }` in English, status 400/413/415/422/429/502.
- `POST /api/extract`: same multipart fields as above, only reads the text (no AI, no analysis). → `{ text, extraction }`. Use it to show OCR'd text to the user for checking or correcting, then send the corrected text to `/api/analyze` as JSON.

### Reading files (PDF, scans, photos)
`src/extract.js`, all on this server, nothing is sent out: MuPDF reads PDF text; a PDF page with (almost) no embedded text and any photo is rendered and read by Tesseract (WASM, Hungarian model from `@tesseract.js-data/hun`; the OCR language is `ocr` in the country file). Sideways or upside-down photos are retried rotated. Common OCR slips that change numbers are fixed (`29,9 96` → `29,9 %`). Speed on the VPS: about 4–5 s per scanned page/photo, PDF text is instant. iPhone HEIC photos are rejected with a message (iOS Safari usually converts to JPG on upload).

`extraction` = `{ method: "text" | "ocr" | "mixed", files: [{ name, kind: "pdf" | "image" | "text", pages, ocrPages, confidence }], ocrPages, confidence (lowest page, 0–100, null without OCR), warnings: [string] }`. When `ocrPages > 0`, show `warnings` to the user: OCR can misread digits, so amounts, interest and THM should be checked against the paper.

For the frontend: highlight each `analysis.risks[i].quote` inside `text` (exact substring match), colour by `severity`.

## Countries and laws (RAG)
Everything country-specific is in `src/jurisdictions/<code>/index.js` (Hungary: `hu`): which laws to index, deadlines, help links, personal-data patterns, extra search terms and prompt notes. To add a country, copy the folder and register it in `src/jurisdictions/index.js`.

Law texts: `npm run ingest -- hu` downloads the statutes listed in the country file from njt.jog.gov.hu, splits them into sections (and annexes, e.g. `THM rendelet 1. melléklet`) and writes `laws/hu/corpus.json` (raw HTML kept in `laws/hu/raw/`; `--offline` rebuilds from it). For long laws njt sends only placeholders for most of the text and the page fills them while you scroll from `/ajax/njtGetBlock.json`; the ingest requests those blocks the same way, so Ptk. and Hpt. come in full without logging in. Footnote markers and the site's menus are removed so the AI's quotes can be checked word for word. It prints the section count per law and warns if an expected section (e.g. Fhtv. 24. §) is missing. A plain-text copy in `laws/hu/manual/<law id>.txt` is used instead of the download if present, and an expected section that is still missing is filled from the seed set and marked `kind: "seed"`.

Hungarian law set (Dec 2026, 1148 sections): Fhtv. (consumer credit, full), Ptk. Book 6 (contracts, unfair terms, loans, suretyship) and the lien rules of Book 5 (5:86-5:149), Hpt. 260-299. § (customer information, contract form, complaints), MNB tv. (incl. the Financial Arbitration Board), 83/2010 Korm. rendelet (THM calculation, incl. the formula annex), KHR tv. (central credit register).

Until the first ingest runs, `laws/hu/corpus.seed.json` is used: a small hand-written development set, NOT official text; the app labels it as such.

How a finding gets its legal proof:
1. The contract (already aliased) is split into paragraphs; each paragraph plus the country's topic terms is a search query.
2. `src/rag/bm25.js` (in-memory BM25, no database or extra service; light Hungarian stemmer plus word pairs so phrases like "késedelmi kamat" count) returns the best sections per query, and the queries are merged by reciprocal rank fusion.
3. Core sections come first: the country file's `coreSections` maps each risk topic to the sections a lawyer would cite (e.g. prepayment -> Fhtv. 23-24. §) and a pattern that detects the topic in the contract. Up to 20 passages go into the prompt as numbered `<legal_sources>`. The dispute features pin the core sections of the risks' categories the same way.
4. The AI must back each risk with `legal_basis: [{ source_id, quote }]`, quoting the passage exactly, and may not state legal limits from memory.
5. The server checks every quote word for word against the law text (`verifyCitations`). Anything that does not match is dropped and counted in `analysis._citations.rejected`. Each surviving item carries `ref`, `law`, `quote`, `url` and the full `sectionText`.
The complaint letter and the reply review use the same retrieval and checking.

`npm run eval:rag` checks retrieval on typical loan clauses (which section ranks first) and on the demo contract (does every risky clause get a relevant section in the prompt). Run it after changing the corpus or the search.


`GET /api/jurisdictions` → countries, laws, deadlines, help links and the corpus status. `POST /api/analyze` also takes `country` (default `hu`) and returns `meta` (country, corpus kind, passages used).

## Dispute case endpoints
- `POST /api/complaint` `{ contractType, risks, note, country }` → `{ subject, subject_en, body, body_en }`: the letter to send in Hungarian (it goes to a Hungarian institution) plus an English translation, with `{{NAME}}`, `{{ADDRESS}}`, `{{CONTRACT_NO}}`, `{{INSTITUTION}}`, `{{DATE}}` placeholders; the frontend fills them in locally.
- `POST /api/review-reply` `{ risks, reply, daysSinceSent, country }` → `{ summary, outcome, unanswered_points, outcome (accepted|partial|rejected|unclear), recommended_next (close|pbt|mnb|new_complaint), explanation, next_steps }`.
- `POST /api/dispute-analysis` `{ case, country }` → `{ summary, where_you_stand, overall_strength, issues[{ risk_id, status (conceded|disputed|not_answered), your_argument, bank_argument, bank_argument_source (stated|likely), counter, strength, evidence, legal_basis }], settlement, recommended_path, path_reason, next_steps, watch_out, state, figures }`. Weighs both parties' positions at the case's current point on the life path. `case` is the browser's dispute case (clauses, letter, the bank's reply, events, escalation, optional `userNote`, `loanTerms`). Deadlines and loan figures are computed by the server, not the AI; personal data is aliased before the call; each issue's quotes are checked word for word. When the loan calculator finds a breached legal cap (THM, late interest, prepayment fee), that law section (from `jurisdictions/<code>` `lending.*.sectionId`) is always given to the AI and added to the matching issue with a verbatim quote, so cap issues always cite the right section.
Both alias personal data before the AI call (effort `low`, faster) and have demo-mode answers. Deadlines come from the country file (Hungary: 30 days for the bank, Hpt. 288. §; 90 days for the arbitration board). Both also return a verified `legal_basis`.

## Loan cost calculator
`POST /api/loan-calc` `{ principal, termMonths, monthlyPayment, upfrontFees, monthlyFees, monthlyInsurance, nominalRate, statedThm, lateInterestRate, prepaymentFeePct, contractDate?, rateType? (fixed|variable), country }` → real THM (EU APR formula from the money actually received and paid, incl. mandatory fees), total cost, hidden fees, what the same money would cost at the legal maximum THM, `capBasis` (which half-year, which base rate, the assumption), and pass/fail checks against the caps, each with its law section and `law.verified` (the rule's quote was found word for word in the official text). Plain maths in `src/calc/loan.js`, no AI, instant.

**The cap is per half-year** (Fhtv. 17/A. § (4)): the base rate valid on the first day of the month before the half-year applies for the whole half-year, i.e. the rate on 1 June for July-December and on 1 December for January-June. `lending.baseRateHistory` lists the rates with their effective dates and MNB sources; the calculator picks the one for the contract date (default: today, stated in `capBasis`). A date earlier than the history returns 422 rather than a guessed cap. Hungary today: 6.25% (valid on 1 June 2026) + 24 = **30.25% for July-December 2026**; 5.5% (1 Dec 2026) + 24 = 29.5% from January 2027. **Add a history entry when a half-year starts** (check the rate valid on 1 June / 1 December).

Prepayment fee (Fhtv. 24. §, checked against the official text): only while the rate is fixed, at most 1% (0.5% if at most a year is left), and nothing for prepayments up to 500,000 HUF once in 12 months. With `rateType: "variable"` any prepayment fee fails the check.
`/api/analyze` also returns `analysis.loan_terms` (the numbers as written in the contract) so the frontend can open the calculator prefilled.

## Demo mode
No API key, or `DEMO_MODE=1` → returns `src/sample-response.json` instantly. Use `DEMO_MODE=1` as the backup during the live demo.

## AI call
`src/analyze.js`: Claude (`claude-opus-5-5`, effort `medium`) with structured outputs, so the reply always matches the schema. Server-side refusal fallback is on (`fallbacks: "default"`). Uploaded files are kept in memory only, never written to disk. Text read from files goes through the same pseudonymisation as pasted text before the AI call.

## Privacy: aliases (step 3)
`src/pseudonymize.js` replaces personal data with aliases before the AI call: `[PERSON_1]`, `[ADDRESS_1]`, `[TAX_ID_1]`, `[SOCIAL_SECURITY_NO_1]`, `[ID_CARD_1]`, `[PHONE_1]`, `[EMAIL_1]`, `[BANK_ACCOUNT_1]`, `[IBAN_1]`, `[DATE_OF_BIRTH_1]`. The same value always gets the same alias. The AI's answer is mapped back, so the user sees the real names; the mapping exists only in memory for that one request.
Names are found after labels like `Adós:`, `Bérlő:`, `Kezes:` (companies with Zrt/Kft/Bank are skipped), plus any `names` sent by the frontend.
`privacy.replaced` lists how many of each type were hidden; `privacy.aiSawText` is the exact text the AI received (nice to show in the demo).

Scanned PDFs (no text layer) are rejected for now.
