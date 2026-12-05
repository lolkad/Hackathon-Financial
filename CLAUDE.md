# CLAUDE.md

Project instructions for Claude Code. The shared guidance for all coding agents is in AGENTS.md:

@AGENTS.md

## Claude-specific notes

- The app itself calls Claude through `@anthropic-ai/sdk` in `backend/src/analyze.js` and `dispute*.js`; the model comes from `CLAUDE_MODEL` in `backend/.env`. Keep structured output (zod schema in `src/schema.js`) when changing prompts.
- Prefer demo mode (`DEMO_MODE=1` or no key) for UI work so you do not spend API credits.
- Before finishing a backend change, start the server once and run `npm run test:demo`; report the "legal basis: x/y" line.
