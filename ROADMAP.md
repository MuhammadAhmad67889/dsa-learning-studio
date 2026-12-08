# DSA Learning Studio — ROADMAP

Phases run one after another, each verified before the next starts (same pattern as System Design Studio 2.0). Per-step gates: lint + typecheck + tests green before a phase counts as done. Humanized code throughout. No AI markers in code/docs/UI.

## Phase 0 — Setup + ERD
- Scaffold Next.js 16 + TypeScript + Tailwind v4 + Prisma 6 (PostgreSQL) + Vitest + ESLint + GitHub Actions CI.
- Write ERD.md from SPEC.md data model. Prisma schema with all tables, relations, indexes. Seed script for 24 lessons + problems + quizzes (real content, not placeholders).
- Deliverable: `pnpm build` green, `pnpm test` green (smoke), CI file present.

## Phase 1 — Foundation: auth + hardening
- Own scrypt auth: register, login, logout, logout-everywhere, password reset flow (token + expiry), email verification hook (codes generated; delivery documented as open gap).
- TOTP MFA hand-rolled with node:crypto (setup QR secret, verify, recovery codes).
- Sessions: HttpOnly Secure SameSite cookies, rotation, revocation, expiry.
- Security headers (CSP, HSTS, X-Content-Type-Options, Referrer-Policy, frame-ancestors), CSRF protection, rate limiting (token bucket), hand-rolled request validation, no internal error leaks.
- Tests: auth flows, session expiry, CSRF, rate limit.

## Phase 2 — RBAC + audit + admin dashboard
- Server-side RBAC middleware on every route/API handler; ownership checks on every user resource (IDOR tests).
- Audit log table + writer (never secrets); admin security dashboard with filters (date, type, severity, user, status).
- Tests: role matrix, IDOR, privilege escalation attempts, audit coverage.

## Phase 3 — Lessons + visualizations + progress
- 8 modules, 24 lessons (real content), step-through visualizations (arrays, linked lists, stacks, queues, trees, graphs, sorting), progress tracking, bookmarks.
- All progress computed server-side. Tests: lesson rendering, progress correctness.

## Phase 4 — Problems + code execution
- 24 problems with hidden test cases; submission flow; execution service interface + local runner (child process, time/memory/output limits, no network, no secrets, cleanup, rate limits).
- Runner labelled demo-grade in UI + docs; Judge0 adapter interface + deployment doc.
- Tests: runner limits (infinite loop, fork bomb attempt, output flood, file access attempt), result validation.

## Phase 5 — Quizzes + achievements
- One 5-question quiz per lesson, server-scored only; achievements computed server-side.
- Tests: score manipulation attempts fail, guest restrictions.

## Phase 6 — Security tests + docs
- The 7 required verification scenarios as automated tests.
- docs/security/* (all 11 docs from SPEC §12) + SECURITY.md + incident response + backup/recovery plans.
- Dependency scan + header/config audit.

## Phase 7 — Verification + deploy prep
- Full test suite, build, manual pass over every page. Deploy checklist: Vercel project + Neon DB (his login step), env vars, health endpoint live check after deploy.

## Progress log
- `DEVELOPMENT_PROGRESS.md` in the project dir, updated per phase with test counts and what was verified.
