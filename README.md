# Unscrewer: contract & loan analyser

A tool for people who cannot afford a lawyer but need advice on a financial contract (loans, credit, leases). Upload a contract and get a plain-language risk analysis, with every legal claim backed by a word-for-word quote from the actual law. It also checks the real cost of a loan (THM/APR) against legal caps and helps write a complaint letter and track a dispute.

Privacy is handled per country. **Hungary is the pilot jurisdiction**: Hungarian contracts, Hungarian law. The UI is in English; quotes stay in the contract's original language. Personal data is replaced with aliases before anything is sent to the AI.

## Repository structure

```
backend/    Node.js + Express API (Claude analysis, RAG over law texts, loan calculator, dispute letters)
  src/
    server.js            routes, serves frontend/dist in production
    analyze.js           Claude call with structured output
    prompt.js, schema.js prompt and response schema
    pseudonymize.js      personal data -> aliases before the AI call
    rag/                 in-memory BM25 search over law sections
    calc/loan.js         THM / total cost / legal cap checks (no AI)
    dispute.js           complaint letter + bank reply review
    jurisdictions/hu/    everything Hungary-specific (laws, deadlines, caps, help links)
  laws/hu/corpus.seed.json  small dev law set used until ingest runs
  scripts/ingest.js     downloads and splits the official law texts
  scripts/test-demo.js  end-to-end check with the demo contract
frontend/   React + Vite UI
  src/components/       UploadForm, Results, ContractView, LegalBasis, Calculator, CasesList, CaseView
  screenshots/          current UI screenshots
step1/      demo materials: fictional loan contract, original prompt, schema, sample answer
```

More detail: [backend/README.md](backend/README.md), [frontend/README.md](frontend/README.md), [step1/README.md](step1/README.md).

## Run locally

Requirements: Node 20.19+ or 22.12+.

```bash
# 1. Backend (port 3001)
cd backend
cp .env.example .env     # add ANTHROPIC_API_KEY, or leave it empty for demo mode
npm install
npm run ingest -- hu     # optional: download Hungarian laws into laws/hu/corpus.json
npm start

# 2. Frontend (port 5173, /api is proxied to the backend)
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and click "Load demo contract".

- **Demo mode**: with no API key, or `DEMO_MODE=1`, the backend returns a saved sample answer instantly. Frontend work does not need a key.
- **Remote backend**: `BACKEND_URL=http://<server>:3001 npm run dev` points the dev frontend at another backend.
- **Production**: `cd frontend && npm run build`, then `cd backend && npm start`. The backend serves `frontend/dist` and the API on one port.

## Team workflow

- Using an AI coding agent? It reads [AGENTS.md](AGENTS.md) (Claude Code: [CLAUDE.md](CLAUDE.md)) with the project rules.

- `main` is the demo-ready branch. Work on a feature branch and open a pull request.
- Never commit `.env` or API keys. `.env.example` lists the variables.
- Generated files stay out of git: `node_modules/`, `frontend/dist/`, `backend/laws/*/corpus.json`, `backend/laws/*/raw/`.
- Frontend devs: the API contract is in [backend/README.md](backend/README.md) (`/api/analyze`, `/api/loan-calc`, `/api/complaint`, `/api/review-reply`, `/api/jurisdictions`).

## Disclaimer

This is a hackathon prototype. It gives information, not legal advice. Law quotes come from the official texts on njt.jog.gov.hu once `npm run ingest -- hu` has run; until then the small seed set in `backend/laws/hu/corpus.seed.json` is hand-written development text, not the official law.
