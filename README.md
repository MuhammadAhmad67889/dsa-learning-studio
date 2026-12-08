# DSA Learning Studio

An interactive platform for learning data structures and algorithms: 8 modules,
24 lessons, one coding problem and one five-question quiz per lesson, with
step-through visualizations, per-user progress, and bookmarks. A practice hub
lists all 24 problems with topic and difficulty filters, and per-module
cheatsheets collect the key patterns and complexity reference tables. The
interface supports light and dark themes (saved per browser), keyboard
operation, and reduced-motion preferences.

**Live:** https://dsa-learning-studio-jet.vercel.app

## Stack

- Next.js 16 + React 19 + TypeScript (strict) + Tailwind CSS v4
- Prisma 6 + PostgreSQL (Neon, free tier)
- Own scrypt auth (no third-party auth provider), TOTP MFA hand-rolled with
  `node:crypto` (Phase 1)
- Vitest for tests, ESLint, GitHub Actions CI

## Status

All seven phases are done and verified: auth + hardening, RBAC + audit
log + admin security dashboard, 24 lessons with visualizations,
24 problems with code execution, server-scored quizzes + achievements,
the seven required security verification scenarios as automated tests,
and the Phase 7 verification + deploy prep. Gates are green:
`pnpm lint`, `pnpm typecheck`, `pnpm test` (380 tests, 37 files),
`pnpm build` (17 pages + 39 API routes). See `ROADMAP.md` and
`DEVELOPMENT_PROGRESS.md` for the per-phase record.

The production deployment runs on Vercel with a free Neon Postgres
database in Singapore. The initial migration and curriculum seed were
applied during the first production build, and `/api/health` reports
the database as up.

## Deploy

Full step-by-step: [`DEPLOY.md`](DEPLOY.md) — create the GitHub repo
`MuhammadAhmad67889/dsa-learning-studio` and push, create the Vercel
project, create the Neon database (Singapore, free tier), set the
environment variables, run `prisma migrate deploy` + `pnpm db:seed`,
then verify with `/api/health` (expect `{"status":"ok","database":"up"}`),
register a user, complete a lesson, run a problem, take a quiz, and
promote the first admin with the SQL in `DEPLOY.md` step 6.

## Run locally

```bash
pnpm install
cp .env.example .env   # then fill in DATABASE_URL
pnpm exec prisma migrate dev   # applies migrations to your database
pnpm db:seed                   # seeds 8 modules, 24 lessons, 24 problems, 24 quizzes
pnpm dev
```

The seed also creates a demo account (`demo@example.com`, role `STUDENT`) only
when `SEED_DEMO=true` and `DEMO_PASSWORD` is set in the environment. The
password is hashed at seed time and is never stored in the repo.

## Database

This project uses Neon (PostgreSQL). Create a free Neon project in the
Singapore region, copy its connection string into `DATABASE_URL` in `.env`,
then run the migrate + seed steps above. The initial migration SQL
lives in `prisma/migrations/0001_init/migration.sql` (generated
without a live database via `prisma migrate diff`); on a live
database it is applied with `prisma migrate deploy`, never by
hand-editing. `prisma validate` checks the schema without a live
database.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start the dev server |
| `pnpm build` | Production build |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest (runs without a live database) |
| `pnpm db:seed` | Seed the full curriculum (8 modules, 24 lessons, 24 problems, 24 quizzes) |

## Honesty notes

- **Email delivery is an open gap.** Verification codes and password-reset
  tokens are generated and stored, but no email provider is connected yet, so
  no email is actually sent. This is labelled, not hidden: the
  `/verify-email` and `/forgot-password` pages say so on screen, reset
  tokens are printed to the server log in development only (never in an API
  response), and the reset page accepts a token the user pastes.
- **MFA secrets are stored as-is.** The TOTP secret is stored in the
  `User.mfaSecret` column without extra encryption, and is returned exactly
  once (at setup). Recovery codes are stored only as SHA-256 hashes.
- **Rate limiting is single-instance.** The token-bucket limiter keeps its
  state in process memory, so a multi-instance deploy would need a shared
  store (for example Redis) behind the same interface.
- **CSP allows `unsafe-inline`.** Next.js renders inline scripts and styles
  for hydration, so a nonce-free `script-src 'self'` policy would block the
  app's own pages. A per-request nonce policy (which needs every page
  rendered dynamically) is the stricter follow-up.
- **The code runner is demo-grade, with no network isolation.** The
  local runner executes submissions in a child process with
  time/output limits, but that is not production isolation: code run
  inside it can reach the network (verified in Phase 6), it has no
  hard memory cap, and Python can read world-readable host files.
  The production path is a Judge0 deployment (see
  `docs/judge0-deployment.md`); the runner is labelled demo-grade
  in the UI and docs, and the problem page says so plainly.
- **Dependency audit:** `pnpm audit` reports 2 high vulnerabilities,
  both transitive via Prisma CLI/config packages (deepmerge-ts stack
  exhaustion, effect ReDoS) — build-time tooling only, not the
  runtime path. The fix is a deliberate Prisma upgrade, not done
  here. See `SECURITY.md`.
- **Seed and migrations have run against the live database.**
  The seed data is asserted by `tests/content-audit.test.ts`
  (8 modules, 24 lessons, 24 problems, 24 quizzes, 120 questions,
  120 test cases). During the first production deployment,
  `prisma migrate deploy` applied the initial migration and
  `pnpm db:seed` seeded the curriculum in Neon.
- **DB-backed pages render blank when the database is down.** The
  home page renders its outline from static data and works without
  a database, but `/lessons`, lesson pages and problem pages query
  Prisma on the server: with no database they answer HTTP 200 with
  just the layout shell and no content or error message. The
  database error itself is only ever logged server-side, never
  leaked to the browser. A visible "could not load" state for these
  pages is still missing.
- **This platform is never claimed to be completely secure.** Security is
  enforced server-side (RBAC, audit log, validation), and Phase 6 runs the
  seven required verification scenarios as automated tests.
