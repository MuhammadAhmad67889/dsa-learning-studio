# CIA triad — how it is implemented here

Dated 2026-12-07. Each limb names the controls that exist in this
codebase and the gaps that remain. This is an implementation record,
not a guarantee.

## Confidentiality — only authorized users see sensitive data

- **Authentication and authorization:** own scrypt auth + TOTP MFA
  (`src/lib/auth-service.ts`, `src/lib/totp.ts`), server-side RBAC
  (`src/lib/rbac.ts`), ownership checks on every user resource
  (`src/lib/authorize.ts`). Verified by Scenarios 1, 2, 4 and 7.
- **Data in transit:** HTTPS/TLS is provided by the hosting platform
  (Vercel) in production; `Strict-Transport-Security` is set in
  `next.config.ts` (`max-age=63072000; includeSubDomains; preload`).
  Local development is plain HTTP by design.
- **Data at rest:** passwords are scrypt-hashed, never plaintext;
  session tokens are stored as SHA-256 hashes; password reset tokens,
  email codes and MFA recovery codes are stored hashed. The database
  itself is Neon PostgreSQL (encryption at rest is Neon's, not
  something this app configures).
- **Secrets:** only in environment variables (`DATABASE_URL`,
  `SESSION_SECRET`, `JUDGE0_URL`/`JUDGE0_API_KEY` when used), never in
  frontend code, logs or API responses. The local runner receives a
  clean env with only `PATH` (`src/lib/local-runner.ts`).
- **Gaps:** MFA secrets are stored in plaintext (see
  `authentication-architecture.md`); email delivery does not exist
  yet, so verification codes cannot reach users.

## Integrity — data cannot be changed without authorization

- **Server-side validation everywhere:** hand-rolled validators in
  `src/lib/validate.ts` (`requireEmail`, `requireString`,
  `requireIntInRange`, `requireSixDigitCode`) plus per-endpoint field
  allow-lists in `readJsonBody` (`src/lib/http.ts`) — unknown fields
  such as `role` are rejected, which is what stops mass assignment.
- **Server-computed scores and progress:** quiz scores are computed in
  `submitQuiz` (`src/lib/quizzes.ts`) from stored `correctIndex`
  values; a `score` field in the request body is ignored. Progress
  rows are created only by `markLessonComplete`
  (`src/lib/progress.ts`); achievements are recomputed on every read
  from real Progress/QuizAttempt/Submission rows
  (`src/lib/achievements.ts`). There is no API that writes an
  achievement or a raw progress row. Verified by Scenario 3.
- **Parameterized queries:** all data access goes through Prisma; the
  codebase contains no `$queryRaw` / `$executeRaw` (pinned by a test in
  `tests/security/injection-xss-csrf.test.ts`). Referential integrity
  comes from the Prisma schema (`prisma/schema.prisma`).
- **Audit trail:** sensitive operations write audit events with
  actor, type, outcome, resource id and timestamp
  (`src/lib/audit.ts`); audit metadata is sanitized so secret-looking
  keys are stripped at any depth. The audit log is append-only — there
  is no update or delete API for it.
- **XSS / CSRF:** React escapes all rendered text; no file uses
  `dangerouslySetInnerHTML` (pinned by test). CSRF is the Origin check
  plus double-submit token in `src/lib/csrf.ts`, enforced in
  `src/proxy.ts` for state-changing API requests.
- **Gap:** the Content-Security-Policy allows `'unsafe-inline'` for
  scripts and styles (Next.js hydration needs it); see the CSP note in
  `src/proxy.ts`.

## Availability — the platform stays usable under abuse

- **Rate limiting:** in-memory token bucket
  (`src/lib/rate-limit.ts`): login 5/15 min, register 5/hour, quiz
  submit 5/hour, problem submit 10/problem/10 min + 30/user/min,
  generic API 100/min (enforced in `src/proxy.ts`). Verified by
  Scenario 6.
- **Execution limits:** the local runner kills runs past a 2 s default
  (5 s ceiling), caps output at 64 KB, caps submitted code at 32 KB
  (`src/lib/execution.ts`), and always deletes its temp directory.
  Verified by Scenario 5 and `tests/execution.test.ts`.
- **Health endpoint:** `GET /api/admin/health` reports database
  reachability and honestly reports backups and execution as "not
  configured" until they exist.
- **Gaps:** rate limiting is single-instance (in-memory); a
  multi-instance deploy needs a shared store. The runner has no hard
  memory cap and no network isolation (see
  `code-execution-architecture.md`). Backups exist only once the Neon
  database is created, and the restore procedure is untested (see
  `backup-recovery-plan.md`).
