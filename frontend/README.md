# Contract analyser – frontend

React + Vite. English UI (pilot jurisdiction: Hungary). Talks to the backend at `/api`.

## Develop
```bash
npm install
npm run dev          # http://localhost:5173, /api is proxied to http://localhost:3001
# backend elsewhere (e.g. the VPS): BACKEND_URL=http://<vps-ip>:3001 npm run dev
```
Needs Node 20.19+ or 22.12+ (Vite 8).

## Build & serve
`npm run build` makes `dist/`. The backend serves `../frontend/dist` on its own port automatically, so on the server one process (port 3001) serves both the app and the API. `dist/` is not committed (it is in `.gitignore`); run `npm run build` on the server after pulling.

## Structure
- `src/App.jsx` – screen switching: upload → loading → results
- `src/api.js` – `analyze({ file | text, names })` → `{ text, analysis, privacy }`
- `src/components/UploadForm.jsx` – drag & drop PDF, paste text, "Load demo contract"
- `src/components/Loading.jsx` – ~55 s progress with steps (the AI call takes ~50 s)
- `src/components/LegalBasis.jsx` – the verified law quotes under each finding (click to see the full section and the official link)
- `src/components/Results.jsx` – verdict, key numbers, risk cards, questions, privacy panel, help links
- `src/components/ContractView.jsx` – contract text with each risk's `quote` highlighted; clicking a card scrolls to its highlight and back
- `src/cases.js` – dispute cases, stored only in the browser (localStorage); deadlines (bank reply 30 days, PBT 90 days)
- `src/components/CasesList.jsx`, `CaseView.jsx` – "My disputes": timeline from complaint letter → bank reply → AI review → PBT / MNB → closed
- `src/index.css` – all styles, colours in `:root`

Ideas for the frontend devs: mobile layout polish, print/PDF export of the result, a "names" input on the upload form (backend already accepts it), nicer empty/error states.
