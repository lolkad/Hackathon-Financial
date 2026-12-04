# Step 1 – demo materials

- `demo-hitelszerzodes.md` – fictional Hungarian consumer loan contract (fake lender, fake borrower) with 8 deliberate problems. This is the demo case.
- `prompt.md` – system + user prompt for the AI call. Provider-agnostic. Output must be JSON.
- `schema.json` – response format. Frontend renders `summary`, `key_numbers`, `risks` (highlight each `quote` in the contract text, colour by `severity`), `questions_before_signing`, `where_to_get_help`, `disclaimer`.
- `sample-response.json` – a hand-written answer for the demo contract. Use it now as mock data for the frontend, and as the fallback if the live AI call fails during the demo.

Before the demo: verify the legal numbers marked in `prompt.md` (current THM cap, prepayment fee caps, late-interest cap) against the Fhtv. (2009. évi CLXII. tv.).
The borrower's name, address and tax ID in the demo contract are there on purpose, to show the anonymisation step in step 3.
