# AAA framework — authentication, authorization, accounting

Dated 2026-12-07. How the three A's are implemented in this codebase,
and what each one does not cover yet.

## Authentication — who are you?

- Own email/password auth with scrypt hashing
  (`src/lib/auth-service.ts`, `src/lib/password.ts`). Password rules:
  8+ characters, at least one letter and one digit.
- Email verification codes (6 digits, hashed, 15-minute expiry, one
  live code at a time). Delivery is a known gap — no email provider is
  connected yet.
- Password reset: random token, SHA-256 hash stored, 1-hour expiry,
  single use, all sessions revoked on reset.
- TOTP MFA hand-rolled with `node:crypto` (30-second steps, 6 digits,
  ±1 step window), plus ten one-time hashed recovery codes
  (`src/lib/totp.ts`).
- Sessions: random token in an `HttpOnly`, `SameSite=Lax` cookie, only
  the SHA-256 hash stored, 7-day expiry, rotation on login and on
  credential changes, per-session and logout-everywhere revocation
  (`src/lib/session.ts`).
- Brute-force protection: login rate limit 5 attempts per 15 minutes
  per IP (`src/lib/rate-limit.ts`, enforced in the login route), and
  failed logins are audit-logged with severity `warning`.
- Full detail: `authentication-architecture.md`.

## Authorization — what are you allowed to do?

- Server-side RBAC only (`src/lib/rbac.ts`): the permission matrix,
  `requireRole` / `requirePermission` / `requireOwnOrRole`, enforced in
  route handlers via `src/lib/authorize.ts` and again inside service
  functions. Frontend role checks are UX only.
- Ownership (IDOR): every per-user resource is checked against the
  session user id; admin is the only exception, and only where the
  matrix allows it. Verified by Scenarios 1 and 2.
- Admin endpoints (`src/app/api/admin/*`) are ADMIN-only server-side;
  the admin dashboard page (`src/app/admin`) checks the role on the
  server and renders a 403 page for anyone else.
- Full detail: `authorization-rbac-matrix.md`.

## Accounting — what did you do?

- Audit log (`src/lib/audit.ts`, `AuditEvent` table): every event
  carries an id, user id (null when there is no user), type,
  timestamp, outcome (`success` / `failure`), resource id where one
  applies, severity (`info` / `warning` / `critical`), IP and user
  agent where appropriate, and sanitized metadata.
- Event types (`AUDIT_EVENT_TYPES` in `src/lib/audit.ts`): `register`,
  `login`, `logout`, `password_reset_request`,
  `password_reset_complete`, `email_verify`, `mfa_setup`,
  `mfa_confirm`, `mfa_disable`, `recovery_code_use`,
  `recovery_codes_regenerated`, `session_revoke`, `role_change`,
  `admin_action`, `admin_session_revoke`, `content_create`,
  `content_update`, `content_delete`, `submission_create`,
  `submission_review`, `quiz_create`, `quiz_update`, `quiz_attempt`,
  `lesson_complete`, `lesson_uncomplete`, `bookmark_add`,
  `bookmark_remove`, `rate_limit_hit`, `csrf_failure`,
  `forbidden_attempt`, `security_alert`.
- **Never logged:** passwords, session tokens, MFA secrets, reset
  tokens, verification codes, submitted code, or API secrets.
  `sanitizeAuditMetadata` strips secret-looking keys at any depth
  before a row is written.
- **Protection:** the audit log is append-only. There is no API or
  service function that updates or deletes audit rows, and only ADMIN
  can read them (`GET /api/admin/audit`, with date / type / severity /
  user / outcome filters via `queryAudit`).
- **Gaps:** audit rows live in the same database as the data they
  describe, so a database compromise could also alter the log. There
  is no separate tamper-evident store and no alerting pipeline — the
  admin dashboard (`/admin`) is the only place events are surfaced,
  and nobody is paged. Failed logins and security events are visible
  there, but only when an admin looks.
