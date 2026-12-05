# AGENTS.md

Guidance for AI coding agents (Claude Code, Codex, Cursor, …) working in this repo. Humans: start with [README.md](README.md).

## What this is

**Unscrewer**: a contract and loan analyser for people who cannot afford a lawyer. A user uploads a financial contract (loan, credit, lease); the app returns a plain-language risk analysis where every legal claim is backed by a word-for-word quote from the official law, checks the real loan cost (THM/APR) against legal caps, and helps write a complaint and track the dispute.

Hungary is the pilot country. Contracts and law texts are Hungarian; **the UI and all user-facing text are English**; quotes stay in the original language.

## Layout

```
backend/   Node.js (ESM) + Express, port 3001; serves frontend/dist in production
  src/server.js              routes: /api/analyze, /api/extract, /api/loan-calc, /api/complaint,
                             /api/review-reply, /api/dispute-analysis, /api/case-timeline, /api/jurisdictions, /api/health
  src/analyze.js             contract analysis (Claude call, structured output)
  src/extract.js             uploads -> text: PDF text (MuPDF), scans and photos via local OCR (Tesseract)
  src/prompt.js, schema.js   prompt and response schema (zod)
  src/pseudonymize.js        personal data -> aliases before any AI call
  src/rag/                   BM25 retrieval over law sections + citation verification
  src/calc/loan.js           THM / total cost / cap checks, pure maths, no AI
  src/dispute.js, disputeAnalysis.js   complaint letter, bank reply review, case analysis
  src/timeline.js, legalFacts.js       case deadlines and next-step rules; legal facts checked against the corpus
  fixtures/dispute/          sample bank replies for npm run test:dispute
  src/jurisdictions/<code>/  everything country-specific (laws, caps, deadlines, PII patterns, topics)
  scripts/ingest.js          downloads official law texts -> laws/<code>/corpus.json
  scripts/eval-retrieval.js  retrieval quality check (npm run eval:rag)
  scripts/test-demo.js       end-to-end check with the demo contract (needs a running backend)
frontend/  React 19 + Vite; components in src/components/
step1/     demo materials: fictional contract, original prompt, schema, sample answer
```

API details: [backend/README.md](backend/README.md).

## Commands

```bash
cd backend && npm install && npm run dev        # API on :3001 (no key => demo mode)
cd frontend && npm install && npm run dev       # UI on :5173, /api proxied to :3001
cd frontend && npm run build && npm run lint    # Vite needs Node 20.19+ / 22.12+
cd backend && npm run ingest -- hu              # download Hungarian laws (needs internet to njt.jog.gov.hu)
cd backend && npm run ingest -- hu --offline    # rebuild corpus from saved raw HTML
cd backend && npm run eval:rag                  # retrieval check, run after touching rag/ or the corpus
cd backend && npm run test:demo                 # analyse the demo contract on the running backend
cd backend && npm run test:dispute              # dispute deadlines/rules offline, then the fixture replies on the running backend
```

`backend/.env` (copy from `.env.example`): `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`, `PORT`, `DEMO_MODE`, `CORS_ORIGIN`. Without a key the backend returns `src/sample-response.json`, so frontend work needs no key.

## Rules that matter

1. **Never let the AI state law from memory.** Legal claims must cite a retrieved passage (`legal_basis: [{ source_id, quote }]`), and `verifyCitations` in `src/rag/index.js` drops any quote that is not word for word in the passage. Do not weaken this check, and do not hard-code legal text into prompts or UI.
2. **Privacy first.** Contract text goes through `pseudonymize()` before any AI call; only the aliased text leaves the server. New features that send text to the AI must do the same. Never log raw contract text.
3. **Country-specific things live in `src/jurisdictions/<code>/`** (laws, caps, deadlines, help links, PII patterns, `topicQueries`, `coreSections`). Keep the rest of the code country-neutral; a new country is a new sibling folder with the same shape.
4. **Legal numbers name their source.** Caps and rates in `lending` carry a `ref` / `sectionId` that exists in the corpus. The THM cap uses the base rate valid on 1 June / 1 December for the following half-year (Fhtv. 17/A. § (4)): add each new rate to `lending.baseRateHistory` with its effective date and MNB URL.
5. **Law corpus** (`backend/laws/<code>/corpus.json`) is generated and git-ignored. It comes from njt.jog.gov.hu (long laws are fetched block by block via `/ajax/njtGetBlock.json`). To add a law: add it to `laws` in the country file (njt id), add expected sections to `EXPECTED` in `scripts/ingest.js`, re-run the ingest, then `npm run eval:rag`. `corpus.seed.json` is hand-written dev text, used only when no corpus exists.
6. **Retrieval changes** must keep `npm run eval:rag` at 10/10 on the demo contract; topic-to-section mappings go in `coreSections`.
7. **No outcome predictions in the dispute flow.** Say whether a verified passage supports the user's reading, never "you will win" or a chance. Fixed legal facts (deadlines, forum rules) go in the country file with a word-for-word `quote`; `legalFacts.js` verifies them.
8. **This is information, not legal advice.** Keep the disclaimer wording in the UI and avoid absolute statements ("this clause is illegal") unless a verified quote supports it.

## Conventions

- ES modules everywhere, Node built-ins via `node:` imports, no TypeScript.
- Small dependencies only; no database or external search service (the RAG is in-memory on purpose).
- Comments explain *why*, briefly. Match the surrounding style.
- UI copy: plain English for non-lawyers, short sentences.

## Git workflow

- `main` is always demo-ready. Work on a feature branch, open a PR into `main`.
- Never commit `.env`, API keys, `node_modules/`, `frontend/dist/`, `backend/laws/*/corpus.json`, `backend/laws/*/raw/`.
- Before a PR: `npm run lint` + `npm run build` in frontend; backend changes should start cleanly and pass `npm run test:demo` (and `eval:rag` if retrieval changed).
- Production: one VPS runs the backend under systemd and serves `frontend/dist`. Frontend-only changes need a rebuild; backend changes need a service restart.
