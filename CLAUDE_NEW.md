# first-chair

A fullstack ski blog. Every agent working on this repo (builder, reviewer, security, fix) reads this file first.
Keep it short: it's sent with every run, so every line here costs tokens.

<!-- TODO: fill in everything marked TODO, delete what doesn't apply. -->

## Layout
- `client/` — frontend. TODO: framework (e.g. React + Vite), styling approach
- `server/` — backend API. TODO: framework (e.g. Express), database + ORM
- `scripts/agents/` — agent pipeline helpers. Don't modify these as part of a ticket.

## Commands
Run these before opening a PR. All must pass.
- Install: `cd client && npm ci` and `cd server && npm ci`  <!-- TODO: confirm -->
- Test: TODO (e.g. `cd server && npm test`)
- Lint: TODO (e.g. `cd client && npm run lint`)
- Build: TODO (e.g. `cd client && npm run build`)

## Conventions
- TODO: e.g. TypeScript strict, functional React components, async/await (no .then chains)
- TODO: API routes live in `server/routes/`, one file per resource
- Validate all request input on the server. Never trust the client.
- Secrets come from environment variables. Never commit `.env` files or keys.

## Rules for agents
- Stay inside the ticket's scope. Note other problems in the PR body instead of fixing them.
- Every bug fix gets a test that would have caught it.
- Never merge PRs, force-push, or push directly to `main`.
- Don't add new dependencies unless the ticket requires it; explain why in the PR body.
- If something is ambiguous, say so in the PR instead of guessing.
