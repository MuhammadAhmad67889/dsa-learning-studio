# Security testing checklist

Dated 2026-12-07. Run this before a deploy and after any change to
auth, RBAC, the runner, or the API. All commands run from the project
root (`~/workspace/dsa-learning-studio`) with pnpm at
`~/.local/share/pnpm/bin/pnpm`.

## How to run the suite

```bash
pnpm lint        # ESLint, must be green
pnpm typecheck   # tsc --noEmit, must be green
pnpm test        # Vitest, must be green (no live Postgres needed)
pnpm build       # Next.js production build, must be green
pnpm audit       # dependency vulnerabilities (see below)
```

## The 7 required verification scenarios

Each scenario is one file under `tests/security/`, with the scenario
named in its top comment and `describe` block:

1. **Students cannot access other students' private data** —
   `scenario-1-cross-user-access.test.ts` (8 tests): progress,
   bookmarks, submissions, quiz attempts, achievements, sessions,
   profile — each checked own-only at the service/API layer.
2. **Students cannot grant themselves admin** —
   `scenario-2-privilege-escalation.test.ts` (7 tests): direct
   role-change call, admin route authorize check, forged `role` in a
   register body (allow-list rejection), register always creates
   STUDENT, self-demotion refusal, admin positive control.
3. **Users cannot manipulate quiz scores or protected progress** —
   `scenario-3-score-manipulation.test.ts` (7 tests): forged
   `{score: 5}` ignored (stored attempt uses computed score), quiz
   fetch leaks no answers, cross-user completion refused, no API
   writes achievements or raw progress rows (route files export GET
   only).
4. **Guests cannot access restricted resources** —
   `scenario-4-guest-access.test.ts` (7 tests): dashboard/progress,
   bookmarks, quiz fetch/submit/attempts, problem run/submit/
   submissions, achievements, admin area, account pages — all 401
   with no session. The public boundary (lesson list/detail, problem
   statement) is asserted 200 on purpose.
5. **Malicious code cannot reach the app server or production data** —
   `scenario-5-malicious-code.test.ts` (8 tests): infinite loops
   (JS + Python) killed on timeout, fork-bomb spawn blocked,
   `process.env` carries no secrets, `/etc/passwd` and app files
   unreadable, metadata address returns nothing. Plus one test that
   pins a **known gap**: outbound network to a local server is NOT
   blocked by the local runner (verified 2026-12-07, Node v24.22.1).
6. **Rate limits hold** — `scenario-6-rate-limits.test.ts` (4 tests):
   login 5/15 min, problem submit 10/problem/10 min, quiz submit
   5/hour, generic API 100/min — each blocks the attempt past the
   limit with 429.
7. **Expired sessions are rejected** —
   `scenario-7-session-expiry.test.ts` (5 tests): past `expiresAt`,
   revoked session, tampered token, logout-everywhere revokes all
   sessions including older ones, no cookie at all.

## OWASP checks

- **SQL injection** — `tests/security/injection-xss-csrf.test.ts`:
  injection-shaped emails rejected or matched to no user, generic
  login error, no `$queryRaw` / `$executeRaw` in `src/`.
- **XSS** — same file: React escapes a `<script>` in lesson text,
  zero uses of `dangerouslySetInnerHTML` in `src/`, lesson reader
  renders paragraphs through React text interpolation.
- **CSRF** — same file plus `tests/csrf.test.ts`: missing token
  rejected, mismatched token rejected, forged Origin rejected (even
  lookalike origins), valid Origin + token accepted.
- **Broken access control** — Scenarios 1, 2, 4 plus
  `tests/idor.test.ts` and `tests/rbac.test.ts`.
- **Security misconfiguration** — `tests/security-config.test.ts`:
  HSTS, nosniff, Referrer-Policy, X-Frame-Options DENY,
  Permissions-Policy from `next.config.ts`; CSP in `src/proxy.ts`
  (including the pinned `'unsafe-inline'` gap); session cookie flags.
- **Vulnerable components** — `pnpm audit` (below).
- **Logging and monitoring** — `tests/audit.test.ts` (audit coverage,
  metadata sanitization, append-only).

## Dependency audit — last run 2026-12-07

Command: `pnpm audit` (run from the project root).

Result: **2 vulnerabilities found — both high severity, 0 critical,
0 moderate, 0 low.**

| Severity | Package | Issue | Path |
|---|---|---|---|
| high | deepmerge-ts (<8.0.0) | Stack exhaustion when merging recursive object graphs (GHSA-ggr8-5vv4-36mx) | `@prisma/client` → `prisma` → `@prisma/config` → `deepmerge-ts` |
| high | effect (<=3.22.0) | ReDoS in `Schema.TemplateLiteral` compiled regex (GHSA-7589-6fvf-x4pw) | `@prisma/client` → `prisma` → `@prisma/config` → `effect` |

Both are **transitive dependencies of the Prisma CLI / config
packages** — build-time and migration tooling, not runtime request
handling. Neither is imported by the app's request path. They are
not fixed here because the fix is a Prisma upgrade (patched
`deepmerge-ts >= 8.0.0`, `effect >= 3.22.1`), which is a dependency
change to make deliberately and re-verify, not silently during a
security-docs phase. Re-run `pnpm audit` after any dependency change
and update this section with the new result — do not leave a stale
count in place.

## What this checklist does NOT cover

- No live-database end-to-end check (no `DATABASE_URL` in this
  environment); tests run against the fake DB.
- No dynamic scan (OWASP ZAP or equivalent) has been run against a
  deployed instance — there is no deployed instance yet.
- No restore test has been performed (see `backup-recovery-plan.md`).
- The runner's network gap (Scenario 5) is a known failing control,
  not a pass.
