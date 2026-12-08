# Authorization and RBAC matrix

Dated 2026-12-07. The single source of truth is `src/lib/rbac.ts`
(`PERMISSIONS`, `ROLE_RANK`, `requireRole`, `requirePermission`,
`requireOwnOrRole`). Frontend role checks are for showing or hiding UI
only — they never decide whether a request is allowed.

## Roles

- **GUEST** — not signed in. Public lessons, public visualizations,
  problem statements only.
- **STUDENT** — dashboard, lessons, submissions, quizzes, bookmarks,
  own progress and achievements.
- **INSTRUCTOR** — manage authorized content and quizzes, review
  permitted submissions, authorized analytics.
- **ADMIN** — users, roles, content, settings, security events.

Roles form a hierarchy (`ROLE_RANK`: ADMIN 3 > INSTRUCTOR 2 >
STUDENT 1 > GUEST 0) for the few checks about seniority; most checks
use one permission from the matrix.

## Role × permission table (from `PERMISSIONS` in `src/lib/rbac.ts`)

| Permission | GUEST | STUDENT | INSTRUCTOR | ADMIN |
|---|:-:|:-:|:-:|:-:|
| lessons.read | yes | yes | yes | yes |
| lessons.manage | no | no | yes | yes |
| quizzes.manage | no | no | yes | yes |
| content.manage | no | no | yes | yes |
| submissions.read.own | no | yes | yes | yes |
| submissions.read.permitted | no | no | yes | yes |
| users.manage | no | no | no | yes |
| roles.manage | no | no | no | yes |
| audit.read | no | no | no | yes |
| admin.dashboard | no | no | no | yes |
| settings.manage | no | no | no | yes |

## How enforcement works

- **Route handlers** call `getAuthorizedUser` / `getAuthorizedAdmin`
  / `getAuthorizedUserForOwner` from `src/lib/authorize.ts`, which
  resolve the session first (`requireAuth`) and then the role. A guest
  gets 401; a signed-in user with the wrong role gets 403 and the
  attempt is written to the audit log as `forbidden_attempt` (the
  privilege-escalation signal the admin dashboard watches).
- **Service functions** re-check ownership themselves
  (`requireOwnOrRole` in `progress.ts`, `bookmarks.ts`, `problems.ts`
  `listSubmissions`, `quizzes.ts` via the API layer), so a service
  cannot be called from a new route and silently skip the check.
- **No route takes a user id from the client and trusts it.** Every
  handler resolves the user from the session cookie and passes its own
  id down (`markLessonComplete(db, user, user.id, ...)`,
  `getProgressApi` reads only the caller's progress). The one
  exception is instructor/admin reads of another user's submissions,
  gated by `submissions.read.permitted`.

## Ownership rules (IDOR approach)

- Progress, bookmarks, quiz attempts, achievements, sessions and the
  profile are own-only: the caller id must equal the owner id, or the
  caller must be ADMIN. Verified by Scenario 1
  (`tests/security/scenario-1-cross-user-access.test.ts`) for every
  resource type, and by `tests/idor.test.ts`.
- Submissions: own by default; an instructor or admin may pass
  `?userId=` to read another user's submissions for a problem
  (`listSubmissions` in `src/lib/problems.ts` throws 403 otherwise).
- Admin role changes (`changeUserRole` in `src/lib/admin-service.ts`):
  ADMIN only; refuses self-demotion and demoting the last admin; every
  change writes a `role_change` audit event. A student cannot grant
  themselves admin — verified by Scenario 2, including a forged `role`
  field in a request body (rejected by the body allow-list, and
  `registerUser` has no role parameter at all).

## Known gaps

- Instructor content management is in the permission matrix but the
  content-management UI and routes are not built yet; the permission
  exists so the matrix stays ahead of the code, not behind it.
- Admin queries filter in code over a newest-first read; that is fine
  at this scale and must move to Prisma `where` clauses at volume.
