# Security documentation — DSA Learning Studio

Dated 2026-12-07. These documents describe how security is actually
implemented in this codebase, with file and function references, and
name the gaps honestly. Nothing here claims the platform is unbreakable:
every known limitation is labelled where it lives, and the test suite
(`tests/security/`) pins the controls that matter most.

Start with `SECURITY.md` at the project root for the short version
(supported versions, how to report a vulnerability, scope, known
limitations). Then read the documents below in order.

## Documents

- `README.md` — this index: what each document covers and how to use
  them.
- `authentication-architecture.md` — scrypt passwords, sessions, TOTP
  MFA, password reset and email verification flows, and what is not
  built yet (email delivery, MFA secret encryption at rest).
- `authorization-rbac-matrix.md` — the role × permission table from
  `src/lib/rbac.ts`, ownership rules, and how IDOR is prevented.
- `cia-triad.md` — how confidentiality, integrity and availability are
  implemented here, with file references.
- `aaa-framework.md` — authentication, authorization and accounting as
  implemented: what is logged, what is never logged.
- `api-security-guidelines.md` — validation, field allow-lists, rate
  limits, CSRF, error handling, mass-assignment rules for new endpoints.
- `database-security-guidelines.md` — Prisma parameterized queries,
  least-privilege `DATABASE_URL`, migrations, Neon backups (restore
  procedure not yet tested — stated in the doc).
- `code-execution-architecture.md` — the local runner's limits, the
  Judge0 path, what is demo-grade, and the threat model for submitted
  code. Includes a verified network-isolation gap found 2026-12-07.
- `incident-response-plan.md` — detect, classify, contain, investigate,
  restore, document. Severity levels and who does what (the owner is a
  solo developer — the plan says so).
- `backup-recovery-plan.md` — Neon backups, what is backed up, restore
  steps, RPO/RTO as targets not guarantees, restore test status: NOT
  yet tested.
- `security-testing-checklist.md` — the 7 required verification
  scenarios, OWASP checks, how to run the suite, and the last
  dependency audit result.
- `vulnerability-reporting.md` — how to report a vulnerability, what to
  include, and what response to expect.

## How to use these documents

- **Adding an endpoint:** read `api-security-guidelines.md` first, then
  `authorization-rbac-matrix.md`. Every new route needs an auth check,
  an ownership check where it touches user data, a body allow-list,
  and a rate limit where it is state-changing or expensive.
- **Changing auth or sessions:** read `authentication-architecture.md`
  and run the Scenario 7 tests (`tests/security/scenario-7-session-expiry.test.ts`).
- **Changing the runner:** read `code-execution-architecture.md` and
  run `tests/security/scenario-5-malicious-code.test.ts`.
- **Before a deploy:** run the checklist in
  `security-testing-checklist.md` — full test suite, `pnpm audit`,
  header check.

## Keeping the docs honest

- A gap is written in the doc that owns it, in plain words, with the
  words "not yet" or "known gap" next to it. Do not soften gaps into
  roadmap items without a date.
- Dates are real: a doc dated 2026-12-07 describes the code as of that
  date. When the code changes, update the doc in the same change.
- `tests/docs.test.ts` asserts that every file listed here exists, so
  a deleted doc fails the suite instead of rotting silently.
