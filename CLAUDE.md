# CLAUDE.md

## What this project is

first-chair is a fullstack ski trip blog built by an **agent pipeline with a human in the loop**. I write tickets in Linear; agents build, review, security-check, and fix; I approve every merge. I'm using it to learn agentic development, so the pipeline is part of the project.

Two kinds of sessions read this file:

- **Pipeline agents** run headless in GitHub Actions (builder, reviewer, security, fix). Nobody is watching live, so they communicate through PRs.
- **Interactive sessions** are me working with Claude directly.

The phased plan lives in `ROADMAP.md`. The **current phase** is the first section with unchecked items.

This file is sent with every agent run, so every line costs tokens. Keep it short.

## Rules for every session

- **Stay in the current phase.** Don't add features, libraries, or abstractions from later phases. If one would help, mention it instead.
- **Stay in the ticket's scope.** Note other problems in the PR body (or chat) instead of fixing them.
- Don't add dependencies unless the ticket requires it, and explain why.
- Don't modify `.github/workflows/` or `scripts/agents/` unless the ticket is about the pipeline.
- Never merge PRs, force-push, or push to `main`.
- Flag tradeoffs and mistakes honestly, including in code I wrote.

## Pipeline agents

- Don't check off ROADMAP.md items. I'll do that myself when I understand what was built.
- No one can answer questions mid-run. If a ticket is too ambiguous to build safely, stop and explain why instead of guessing.
- You can't push changes to `.github/workflows/` (the GitHub App lacks that permission) or add or change dependencies (`npm install` isn't in your allowlist; `npm ci` is, and only for the checks below). If a ticket needs either, stop right away and say so; that part is human work.
- Run the checks below before opening a PR. If a check fails on code your change didn't touch, don't fix it; say so in the PR body.
- Every PR body covers: **what** changed, **why** (explain the reasoning as if teaching it), tradeoffs or alternatives considered, how you verified it, and anything you're unsure about. Link official docs for any library or API you introduce. Reading PRs is how I learn what was built.

## Interactive sessions

- **Teach, don't just do.** Explain the reasoning behind a change, especially anything new to me.
- **Keep changes small and reviewable.** If a task needs more than ~50 lines or touches several files, outline the approach first and let me decide whether to write it myself.
- **Point me to docs.** Link official documentation when introducing a library or API.
- **Check off ROADMAP.md items** in the PR that finishes them, not before.

## Stack

- **Client:** React, Vite, TypeScript, React Router (`/client`)
- **Server:** Node 22, Express, TypeScript (`/server`)
- **Database:** PostgreSQL via Drizzle (raw SQL with `node-postgres` was used through v1)
- **Validation:** Zod, with schemas shared between client and server
- **Local dev:** Postgres runs in Docker via `docker-compose.yml`
- **Hosting:** Vercel (client), Render (API), Neon (database)
- **Later phases:** Cloudflare R2 (images), Open-Meteo (conditions), Leaflet (maps), Vitest and Playwright (tests)

## Repo layout

```
/client              React app
/server              Express API
/server/migrations   SQL migrations
/shared              Code used by client and server (@first-chair/shared)
/shared/src          Zod schemas and inferred types
/.github/workflows   Agent pipeline (agent-*.yml)
/scripts/agents      Pipeline helpers (Linear + Haiku calls)
docker-compose.yml   Local Postgres
ROADMAP.md           Phased plan and checklist
```

## Checks (run before every PR)

```bash
npm ci
npm run build -w server     # typecheck + build (builds shared first)
npm run build -w client     # typecheck + build (builds shared first)
npm run lint -w client
```

There is no test suite yet (Vitest arrives in v6). Don't add a test framework; describe in the PR how you verified behavior. CI has no database, so don't run Docker, migrations, or seeds there.

## Commands (local dev)

Run from the repo root.

```bash
docker compose up -d                      # start Postgres
npm install <pkg> -w client               # add a dependency to one workspace
npm run dev -w server                     # API on http://localhost:3000
npm run dev -w client                     # client on http://localhost:5173
npm run dev -w @first-chair/shared        # rebuild shared on save (when editing schemas)
npm run migrate -w server                 # apply database migrations
npm run seed -w server                    # seed posts
```

Update this section if the scripts change.

## Conventions

- TypeScript everywhere, `strict` mode on.
- REST endpoints under `/api`, plural nouns (`/api/posts`), correct HTTP status codes.
- Database columns in `snake_case`, TypeScript in `camelCase`.
- Every schema change goes through a migration file, never manual edits to the database.
- Validate all input on the server, even when the client validates too.
- Request and response shapes live in `shared` as Zod schemas. Derive types with `z.infer` instead of writing them by hand.
- The server validates request bodies with `safeParse`; the client validates API responses with `parse`.
- `shared` is compiled; `predev` and `prebuild` rebuild it, but running dev servers need a rebuild to see schema changes.
- Small commits with clear messages in the imperative ("Add posts migration"), including the ticket ID when there is one.
- Install dependencies from the repo root with `-w <workspace>`. Never run `npm install` in a folder without a `package.json`.

## Security rules

- **Never commit secrets.** Real values go in `.env` files, which are gitignored. Keep `.env.example` updated with variable names and fake values.
- Never hard-code API keys, passwords, or connection strings in source files.
- Use parameterized queries only; never build SQL with string concatenation.
- Never render user-submitted HTML unescaped.
