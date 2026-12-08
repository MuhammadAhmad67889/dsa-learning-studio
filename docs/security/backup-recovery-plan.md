# Backup and recovery plan

Dated 2026-12-07. Backups are provided by Neon (the PostgreSQL
host), not by this app. This plan states what is backed up, how a
restore is done, and — honestly — that the restore has not been
tested yet.

## What is backed up

Everything in the Neon PostgreSQL database for this project:

- `User` (including password hashes and MFA secrets — restore
  handling must treat a backup as sensitive data, same as the live
  database),
- `Session`, `PasswordResetToken`, `EmailVerificationCode`,
  `MfaRecoveryCode`,
- `AuditEvent` (the accounting record — a restore must not silently
  lose audit history),
- `Module`, `Lesson`, `Problem`, `TestCase`, `Quiz`, `QuizQuestion`,
  `QuizAttempt`, `Progress`, `Bookmark`, `Submission`,
  `ContentChange`.

What is NOT in the database and therefore NOT in a database backup:
the code (in GitHub), environment variables (in Vercel — record
which variables exist, never their values), uploaded files (there
are none — the app has no file uploads), and the seed curriculum
(which is in `prisma/seed-data/curriculum.ts` and can be re-seeded).

## How Neon backups work

- Neon provides point-in-time recovery and snapshots for the
  project. The exact retention window depends on the Neon plan in use
  (free tier). Check the Neon dashboard for this project for the
  retention that actually applies — do not quote a retention period
  from memory.
- `GET /api/admin/health` reports backup status as "not configured"
  until a Neon database actually exists for this project. That status
  is honest: before the database is created, there is nothing to back
  up.

## Restore steps

1. In the Neon dashboard, pick the restore point (a snapshot or a
   point in time before the bad change).
2. Restore into a **new branch / new database first**, not over the
   live one. Verify the data by hand: spot-check user counts, a
   known lesson, recent audit events, and that the schema matches
   the current migrations.
3. Run `prisma migrate deploy` against the restored database if the
   schema has moved on since the restore point.
4. Point the app at the restored database by updating `DATABASE_URL`
   in Vercel, then redeploy.
5. Revoke all sessions after a restore (`revokeAllSessions` for every
   user, or rotate `SESSION_SECRET`), because a restore can resurrect
   sessions that were revoked after the restore point.
6. Verify: sign in, open the dashboard, check progress and the admin
   overview, and confirm the audit log covers the incident window.

## RPO and RTO (targets, not guarantees)

- **RPO target:** 1 hour of data loss at most (Neon point-in-time
  recovery). This is a target: it holds only if the Neon plan's
  retention covers the restore point needed.
- **RTO target:** 4 hours from deciding to restore to the app serving
  traffic again. This is a target, not a measured time — the restore
  has never been timed.

## Restore test status: NOT yet tested

No restore has ever been performed for this project, and no restore
has been timed. The procedure above is written from Neon's
documentation and the schema, not from a rehearsal. The first restore
test should be: restore a snapshot into a throwaway Neon branch,
point a local dev server at it, verify the checks in step 2, and
record the time it took. Until that happens, treat RPO/RTO as
aspirations. Re-test after any schema change that adds a table.
