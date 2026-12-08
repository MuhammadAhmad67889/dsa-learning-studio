# Authentication architecture

Dated 2026-12-07. Own email/password auth — no third-party identity
provider. All logic lives in `src/lib/auth-service.ts`,
`src/lib/password.ts`, `src/lib/totp.ts`, `src/lib/session.ts` and
`src/lib/mfa-challenge.ts`; route handlers under `src/app/api/auth/`
are thin wrappers.

## Passwords

- Hashing: scrypt via `node:crypto`, format `scrypt$<salt>$<hash>`
  (`hashPassword` / `verifyPassword` in `src/lib/password.ts`).
  Passwords are never stored in plaintext and never logged.
- Rules (`passwordProblems` in `src/lib/password.ts`): at least 8
  characters, at least one letter, at least one digit, maximum 128
  characters. There is no breached-password list check — that is a
  known gap, not a feature.
- Password changes and resets revoke all sessions
  (`revokeAllSessions` in `src/lib/auth-service.ts`), so a stolen
  session stops working when the password changes.

## Sessions

- A random 32-byte token goes to the browser; only its SHA-256 hash is
  stored in the `Session` table (`src/lib/session.ts`:
  `createSession`, `hashSessionToken`). Stealing the database alone
  does not give away usable tokens.
- Cookie (`buildSessionCookie`): `HttpOnly`, `SameSite=Lax`, `Path=/`,
  `Max-Age` 7 days, `Secure` only in production so local development
  over plain HTTP still works. Tokens are never put in `localStorage`.
- Lifetime: 7 days (`SESSION_TTL_MS` in `src/lib/session.ts`).
  Expired sessions are rejected by `requireAuth` — see Scenario 7
  (`tests/security/scenario-7-session-expiry.test.ts`).
- Rotation: `rotateSession` revokes the old token and issues a fresh
  one on login and whenever credentials change (prevents session
  fixation from a token seen earlier).
- Revocation: `revokeSession` (one session), `revokeSessionById`
  (own-only — a student cannot revoke another student's session),
  `revokeAllSessions` (logout everywhere, `POST /api/auth/logout-all`).

## TOTP MFA (hand-rolled, no dependency)

- `src/lib/totp.ts`: RFC 6238 TOTP, 30-second steps, 6 digits, ±1 step
  window, own base32 codec, HMAC-SHA1, all with `node:crypto`.
- Setup: `POST /api/auth/mfa/setup` generates the secret and returns
  an `otpauth://` URL for the authenticator app; `confirm` verifies a
  code before MFA is marked enabled. Disabling MFA requires the
  password plus a TOTP code.
- Recovery codes: ten one-time 8-character codes, stored hashed
  (`hashRecoveryCode`), each usable once. Regenerating codes retires
  the old set.
- Login with MFA enabled returns `{ mfaRequired: true, challengeId }`
  and no session; the second step (`POST /api/auth/login/mfa`) consumes
  the challenge and only then creates a session.

## Password reset flow

- `POST /api/auth/request-password-reset` creates a random 32-byte
  token, stores only its SHA-256 hash, 1-hour expiry. Resetting with a
  valid token sets the new password and revokes all sessions.
- Reset tokens and email verification codes are single-use and expire
  (verification codes: 15 minutes, 5 attempts).

## Email verification

- Registration creates a 6-digit verification code (SHA-256 hashed,
  15-minute expiry). Only one code is live at a time; issuing a new one
  retires earlier codes.

## What is NOT built (known gaps, 2026-12-07)

- **Email delivery does not exist yet.** Verification and reset codes
  are generated and stored, but no email provider is connected, so no
  email is ever sent. Until a provider is connected, verification and
  password-reset-by-email cannot complete for a real user. This is
  labelled in the UI and README, and must not be described as working.
- **MFA secrets are stored in plaintext in the database**
  (`User.mfaSecret`). They are never returned in API responses, but
  they are not encrypted at rest. Encrypting them (or moving them to a
  secrets store) is open work.
- **No breached-password screening** (see above) and **no step-up
  re-authentication** for sensitive operations beyond password+MFA
  checks on MFA disable.
- **No account lockout after repeated failures** — only rate limiting
  (5 logins per 15 minutes per IP). A distributed brute-force across
  many IPs is not stopped by this.
