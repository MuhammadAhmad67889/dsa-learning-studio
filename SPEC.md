# DSA Learning Studio — SPEC

Source: `~/workspace/user/files/DSA_Learning_Studio_Security_Architecture.pdf` (the security plan).
Owner: Muhammad Ahmad. Repo (to create): `MuhammadAhmad67889/dsa-learning-studio`.
Stack (his standing rules): Next.js 16 + TypeScript + Tailwind v4 + Prisma 6 + PostgreSQL (Neon free, Singapore) + own scrypt auth (no Clerk/Supabase — his §10 adjustment governs; the PDF allows "another reputable identity provider", and own auth is what CareerCraft already proves). Humanized code, small clearly named functions, comments only where they explain WHY. No AI-tool names in code/docs/UI. No secrets in repo.

## Product scope (bounded v1)

An interactive Data Structures & Algorithms learning platform. 8 modules, 24 lessons, one quiz per lesson, 24 coding problems (one per lesson), interactive visualizations for the core structures.

Modules: 1. Arrays & Strings, 2. Linked Lists, 3. Stacks & Queues, 4. Trees, 5. Graphs, 6. Sorting & Searching, 7. Hashing, 8. Dynamic Programming.
Each lesson: explanation steps, an interactive visualization (step-through array/list/tree/graph operations), one coding problem with hidden tests, one 5-question quiz. Progress, bookmarks, streaks per user. No fake features: every button does something real.

Roles (PDF §2): Guest (public lessons + public visualizations only), Student (dashboard, lessons, submissions, quizzes, bookmarks, own progress), Instructor (manage authorized content, quizzes, assignments, review permitted submissions, authorized analytics), Admin (users, roles, content, settings, security events).

## Security architecture (PDF → implementation)

- **CIA**: HTTPS/TLS (Vercel), scrypt password hashing (never plaintext), secrets only in env vars, never in frontend/logs/responses. Server-side validation everywhere; Prisma parameterized queries; no unsafe raw SQL. Scores/achievements/progress computed and stored server-side only — never trust browser values.
- **AAA**: own email/password auth + email verification hook (no email service yet — verification codes are generated, delivery is a documented gap until he connects an email provider) + TOTP MFA hand-rolled with node:crypto (no dependency). Sessions: HttpOnly Secure SameSite cookies, rotation, logout-everywhere, revocation. Brute-force protection + login monitoring. RBAC enforced on every server route/API handler — frontend role checks are UX only. Audit log table for logins, password/MFA changes, role changes, admin ops, submissions, security events (event id, user id, type, timestamp, outcome, resource id; never passwords/tokens/secrets).
- **Defense in depth**: security headers (CSP, HSTS, X-Content-Type-Options, Referrer-Policy, frame restrictions) via next.config + middleware; CSRF protection on cookie state-changing requests (origin check + token); rate limiting per endpoint (in-memory token bucket for v1, documented as single-instance); Zod-free hand-rolled request validation (his stack rule); CORS restricted; mass-assignment blocked (explicit field allow-lists); request size limits; no internal errors leaked.
- **Code execution (PDF §5 — highest risk)**: HONEST LIMIT. A production-grade isolated Judge0 deployment is out of scope for this build (needs separate infra). v1 implements the execution service interface + a local runner: child process, non-root, CPU/time/memory/output limits, no network, no secrets in env, auto-cleanup, submission rate limits, output validated before return. It is labelled in the UI and docs as **demo-grade execution — not production isolation**. The Judge0 adapter interface + deployment doc are included so production can swap it in. Never claim the local runner is secure isolation.
- **Database**: Prisma + PostgreSQL (Neon). Least-privilege connection string, migrations, referential integrity, backups via Neon (documented; restore tested by procedure, not claimed).
- **Admin security dashboard**: protected server-side (admin role only). Shows users + active sessions, failed logins + suspicious auth events, recent admin ops + security alerts, API anomalies + execution failures, dependency/backup status, recent audit events. Filters: date, event type, severity, user, status.
- **Monitoring**: login failures, suspicious logins, unusual API traffic, unauthorized access attempts, privilege escalation attempts, abnormal execution, admin actions, resource use. Health endpoint. Incident response plan doc.
- **Docs (PDF §12)**: SECURITY.md, auth architecture, RBAC matrix, CIA + AAA implementation docs, API security guidelines, DB security guidelines, code execution architecture, incident response plan, backup/recovery plan, security testing checklist, vulnerability reporting procedure. All under `docs/security/`.
- **Acceptance (PDF §13)**: security tests must pass, including the 7 required verification scenarios (student cannot read another student's data; student cannot self-grant admin; quiz scores/progress cannot be manipulated; guests cannot reach restricted resources; malicious code cannot reach the app server or production data; rate limits hold; expired sessions are rejected). Never claim the platform is completely secure.

## Data model (ERD.md to be written in Phase 0)

User (role, email, passwordHash, mfaSecret?, emailVerified, createdAt), Session (token hash, userId, expiresAt, revokedAt, ip, userAgent), AuditEvent, Lesson, Problem, TestCase, Submission (code, language, status, output, userId, problemId), Quiz, QuizQuestion, QuizAttempt (server-scored), Progress (lessonId, userId, completedAt), Bookmark, ContentChange (instructor edits, audited).

## Phases (ROADMAP.md)

0. Setup + ERD + scaffold (Next.js 16, Tailwind v4, Prisma, Vitest, ESLint, CI).
1. Foundation: auth (register/login/logout, sessions, password reset flow, TOTP MFA), security headers, rate limiting, validation helpers.
2. RBAC + audit log + admin security dashboard.
3. Lessons + visualizations (8 modules, 24 lessons) + progress + bookmarks.
4. Problems + code execution (local runner + Judge0 interface) + submissions.
5. Quizzes (server-scored) + achievements.
6. Security test suite (the 7 scenarios) + docs/security/* + SECURITY.md.
7. Verification, deploy prep (Vercel + Neon — his step: Vercel login), live check.

## Open decisions (his)

- Vercel project + Neon DB creation (his login step, like the other apps).
- Email provider for verification/reset emails (currently generated, undelivered — labelled honestly).
- Judge0 deployment for production-grade execution (documented path, not built).
- Whether to seed demo login (demo@example.com / demo-password-123, same as his other apps).
