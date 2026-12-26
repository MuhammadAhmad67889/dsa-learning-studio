# DSA Learning Studio

I built this to learn DSA by stepping through algorithms and solving small problems. It has 8 modules, 24 lessons, 24 problems, and a quiz for each lesson.

**Live:** https://dsa-learning-studio-jet.vercel.app

## What works

- Step-through visualizations with seek, speed control, an execution log, and variables.
- Custom or random input for array and sorting visualizations.
- JavaScript and Python problems with sample tests, hidden tests, drafts, and submission history. Regular accounts run the JavaScript sample tests in the browser; server-side runs and recorded submits are limited to admin accounts until the runner is isolated.
- Editor font size, word wrap, copy/download, restore from a submission, and basic auto-indent.
- Progress, bookmarks, practice filters, cheatsheets, light/dark themes, and keyboard controls.
- Own scrypt auth, TOTP MFA, server-side RBAC, audit log, and an admin security dashboard.

## Stack

Next.js 16, React 19, TypeScript, Tailwind CSS v4, Prisma 6, and PostgreSQL on Neon.

## Run locally

```bash
pnpm install
cp .env.example .env
pnpm exec prisma migrate dev
pnpm db:seed
pnpm dev
```

Set `DATABASE_URL` in `.env` before running migrations. The seed creates a demo account only when `SEED_DEMO=true` and `DEMO_PASSWORD` are set.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Current test count: 409 tests in 40 files.

## Known limits

- Email is not connected yet, so verification and password-reset messages are not sent.
- Code runs through a demo-grade local runner, not a production sandbox, so server execution is admin-only for now. Judge0 is the planned replacement.
- There is no debugger or syntax highlighting yet.
- MFA secrets do not have extra encryption at rest.
- Rate limiting is in memory, so it only fits a single server instance.

Deployment notes are in [`DEPLOY.md`](DEPLOY.md).
