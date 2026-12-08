# API security guidelines

Dated 2026-12-07. Rules for every endpoint in this app, new or
existing. Each rule names where it is enforced today.

## Checklist for a new endpoint

1. **Authenticate first.** Call `requireAuth` (or
   `getAuthorizedUser` / `getAuthorizedAdmin` from
   `src/lib/authorize.ts`) before touching any data. Public reads are
   the exception and must be named as public in the route comment
   (today: lesson list/detail, problem statement).
2. **Authorize the action.** `requireRole` / `requirePermission` for
   role checks; `requireOwnOrRole` whenever the route addresses one
   user's resource. Never trust a `userId` from the request body or
   query string — resolve the user from the session.
3. **Allow-list the body.** `readJsonBody(request, [...])` in
   `src/lib/http.ts` rejects unknown fields. Add only the fields the
   endpoint actually uses. A `role`, `score`, `completedAt` or
   `userId` field in a body is a red flag — check it is not there
   before adding the endpoint.
4. **Validate every value.** Use `src/lib/validate.ts`
   (`requireEmail`, `requireString`, `requireIntInRange`,
   `requireSixDigitCode`). Reject, never coerce: an out-of-range quiz
   answer is a 400, not a guess.
5. **Rate-limit state-changing or expensive endpoints.** Use the
   constants in `src/lib/rate-limit.ts` (login 5/15 min, register
   5/hour, quiz submit 5/hour) or the per-problem limits in
   `src/lib/problems.ts` (10/problem/10 min, 30/user/min). Pass a fresh
   limiter in tests so tests cannot starve each other.
6. **Return safe shapes only.** Use the public serializers
   (`toPublicUser`, `getQuizForLesson`, `toPublicProblem`): never
   `passwordHash`, `mfaSecret`, quiz `correctIndex`, explanations
   before submission, or hidden test cases.
7. **Audit sensitive actions.** `logAudit` for logins, password/MFA
   changes, role changes, admin ops, submissions and quiz attempts.
   Never put secrets, tokens or submitted code in audit metadata.

## Existing controls

- **Validation:** hand-rolled, no validation library, per the project
  rules. Bodies are capped at 100 KB (`MAX_JSON_BODY_BYTES` in
  `src/lib/validate.ts`); oversized bodies get 413.
- **Mass assignment:** blocked by the allow-list in `readJsonBody`.
  Verified by Scenario 2 (forged `role` rejected) and
  `tests/validation.test.ts`.
- **CSRF:** `src/proxy.ts` runs `isCsrfValid` (`src/lib/csrf.ts`) on
  state-changing `/api/*` requests: Origin must match `APP_URL` when
  present, and the `x-csrf-token` header must equal the `dsa_csrf`
  cookie. Forged-Origin tests live in
  `tests/security/injection-xss-csrf.test.ts`.
- **Rate limits:** generic API limit 100/min per IP in `src/proxy.ts`
  (429 with `Retry-After`); per-endpoint limits in the routes listed
  above. Verified by Scenario 6.
- **CORS:** there is no open CORS policy — the app serves its own
  frontend from the same origin, and the CSRF Origin check is what
  keeps cross-site requests out. Do not add a permissive CORS header
  without a reason written down here.
- **Error handling:** `errorResponse` / `handleApi` in
  `src/lib/http.ts` map `ValidationError` to 400, `AuthError` to its
  status, and everything else to a generic 500 ("Something went
  wrong.") — internal details, stack traces and database errors never
  reach the client. Login failures always say "Email or password is
  incorrect.", whether the email exists or not (no user enumeration).
- **Injection:** all data access goes through Prisma; no
  `$queryRaw` / `$executeRaw` anywhere (pinned by test). User input is
  never interpolated into a query, a shell command, or a file path —
  the runner spawns with an argument list, never a shell string.

## What not to do

- Do not add an endpoint that writes achievements, progress rows,
  quiz scores or roles from client input. Those are server-computed;
  Scenario 3 exists to keep them that way.
- Do not return the full quiz (with answers) or the full problem (with
  hidden cases) from any read path.
- Do not log request bodies. They can contain passwords, codes and
  submitted code.
