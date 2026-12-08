# Incident response plan

Dated 2026-12-07. This platform is run by a solo developer (the
owner, Muhammad Ahmad). There is no on-call rotation and no security
team — the plan is written for one person with admin access to the
Vercel project, the Neon database, the GitHub repo, and the domain.
Keep it short enough that one person can actually follow it at 2 a.m.

## Detect

Signals, and where each one is visible:

| Signal | Where to see it |
|---|---|
| Repeated failed logins, suspicious logins | `/admin` → Failed logins; `GET /api/admin/security-events` |
| Privilege escalation attempts | Audit events of type `forbidden_attempt` (severity `warning`) |
| CSRF / rate-limit abuse | Audit events `csrf_failure`, `rate_limit_hit` |
| Unauthorized access attempts | Audit events with outcome `failure` on protected routes |
| Abnormal code execution | Submission rows with status `TIME_LIMIT_EXCEEDED` / `RUNTIME_ERROR` at unusual volume; admin health |
| Admin actions | Audit events of type `role_change`, `admin_action`, `admin_session_revoke` |
| Unusual resource use | Vercel and Neon dashboards (outside this app) |

There is no alerting pipeline: nothing pages anyone. Detection
happens when the owner checks `/admin` or notices something wrong.
That is a known gap — the dashboard is the only monitoring surface.

## Severity levels

- **Critical — act now:** suspected account takeover of an admin,
  data breach or exposure of user data, the runner escaping onto the
  app server, database credentials leaked. Drop everything else.
- **High — same day:** a single user account compromised, a privilege
  escalation that succeeded, repeated probing that suggests an active
  attack, the app returning other users' data.
- **Medium — this week:** rate-limit or CSRF abuse from one source,
  a dependency vulnerability with a published fix, a bug that leaks
  non-sensitive data (for example quiz answers before submission).
- **Low — next change:** a hardening improvement with no live abuse,
  a documentation gap, a test gap.

## Contain

1. **Revoke sessions.** For a compromised user: revoke their sessions
   from `/admin` → Sessions, or `revokeAllSessions` for that user.
   For a compromised admin: revoke all of their sessions first, then
   change their password (which revokes all sessions anyway).
2. **Block the source.** Rate limits already slow one IP; for a
   persistent attacker, block at the Vercel / hosting level — there is
   no in-app IP blocklist.
3. **Rotate secrets.** If `SESSION_SECRET` or `DATABASE_URL` may have
   leaked: rotate them in Vercel/Neon, redeploy, and revoke all
   sessions. Assume any session created before the rotation is
   untrustworthy until revoked.
4. **Take the runner offline if execution is the problem.** Set the
   execution provider to a no-op or disable the submit routes; do not
   leave a suspected escape running while investigating.
5. **Do not delete evidence.** Do not delete audit rows, submissions,
   or logs while investigating — the audit log is append-only by
   design, and deleting rows destroys the record of what happened.

## Investigate

- Pull the audit events for the affected users and time window
  (`GET /api/admin/audit` with date/type/user filters).
- Establish: what was accessed, by whom, from which IP, and when.
  Check whether the attacker reached data beyond their own account
  (Scenario 1 controls are the test for this).
- Preserve: export the relevant audit events and note the exact
  times, IPs and user ids. Screenshots of the admin dashboard are
  acceptable evidence for a solo operation.
- Root cause: which control failed — a missing ownership check, a
  leaked secret, a dependency, the runner? Write it down before
  fixing, or the fix will be a guess.

## Restore

- Fix the root cause in code, add or extend a test that reproduces
  the incident (a Scenario test if it fits one of the 7, otherwise a
  focused regression test), and verify the full suite is green.
- Restore data from the Neon backup if data was changed or deleted
  (see `backup-recovery-plan.md` — restore is untested, so verify the
  restored data by hand).
- Re-enable anything taken offline, in order: database, app, runner.
- If user data was exposed, tell the affected users what was exposed
  and what was done. Do not hide a breach.

## Document

- Write a short incident note: date, severity, what happened, what
  was affected, root cause, what was fixed, and what test now covers
  it. Keep it in the repo next to this plan (a dated file under
  `docs/security/`), so the next incident starts from evidence instead
  of memory.
- After a Critical or High incident, re-run the full security
  checklist (`security-testing-checklist.md`) before calling the
  incident closed.
