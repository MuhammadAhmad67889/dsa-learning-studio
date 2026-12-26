# Security Policy

## Supported versions

| Version | Supported |
|---|---|
| `main` (current development) | Yes — the only version receiving fixes |
| Anything deployed earlier | No — only the current live deployment |

The live site runs the current `main`. "Supported" means that
deployment and the code on `main`.

## How to report a vulnerability

Email **muhammadahmad.codes@gmail.com** with a subject line starting
`[DSA Security]`. Include what is affected, step-by-step reproduction,
and the impact you confirmed. Do not include real passwords, session
tokens, or other people's personal data. Do not publish the issue
before it is fixed.

Full procedure, scope and response times:
`docs/security/vulnerability-reporting.md`.

## Scope

In scope: this repo's web app (routes, auth, RBAC, sessions, quizzes,
problems, the local code runner, the admin dashboard), the Prisma
schema and seed, and the deployment configuration here. Out of scope:
Vercel, Neon and GitHub themselves, and third-party packages (report
those upstream).

## Honest statement

This platform is not claimed to be completely secure. Security
controls are tested (see `docs/security/security-testing-checklist.md`
and `tests/security/`), but controls are not proof, and new issues can
still exist. The documents under `docs/security/` name the known
limitations as they stand.

## Known limitations

- **Demo-grade code execution, admin-only.** The local runner is not
  production isolation. Verified 2026-12-07: it does not block
  outbound network (a `fetch()` to a local server succeeds), has no
  hard memory cap, and Python has no permission-model sandbox.
  Because of that, server-side execution is restricted to admin
  accounts; everyone else runs the JavaScript sample tests in their
  own browser. Judge0 is the production path and is not deployed yet.
- **Email delivery does not exist yet.** Verification and password
  reset codes are generated but no email is sent, so those flows
  cannot complete for a real user until an email provider is
  connected.
- **MFA secrets are stored in plaintext** in the database (never
  returned by the API, but not encrypted at rest).
- **CSP allows `'unsafe-inline'`** for scripts and styles (Next.js
  hydration needs it); a nonce-based policy is the named follow-up.
- **Single-instance rate limiting.** The in-memory token bucket does
  not share counts across server instances.
- **No alerting pipeline.** The admin dashboard is the only place
  security events surface; nothing pages anyone.
- **Backups and restore are untested.** Neon backups exist only once
  the database is created, and no restore has ever been performed or
  timed.
- **Dependency audit, 2026-12-07:** `pnpm audit` reports 2 high
  severity vulnerabilities, both transitive via the Prisma CLI
  (`deepmerge-ts`, `effect`), in build-time tooling — not in the
  runtime request path. See
  `docs/security/security-testing-checklist.md` for the full result.
