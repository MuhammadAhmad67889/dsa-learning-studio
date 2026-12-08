# Database security guidelines

Dated 2026-12-07. PostgreSQL on Neon (free tier, Singapore region),
accessed through Prisma 6. Schema: `prisma/schema.prisma`. Seed:
`prisma/seed.ts` + `prisma/seed-data/curriculum.ts`.

## Access

- **One connection string, one environment variable.**
  `DATABASE_URL` lives in `.env` (local) or Vercel environment
  variables (production). It is never committed, never logged, and
  never sent to the browser. `.env.example` carries placeholder values
  only.
- **Least privilege:** the connection string used by the app should
  belong to a database user that can only do what the app needs
  (read/write its own tables). It must not be a superuser, and it must
  not be shared with other projects. Today the Neon project is created
  per app, so the credential is already scoped to this database — but
  the privilege level of the Neon owner credential itself has not been
  narrowed to a least-privilege role. That is open work, not done work.
- **Separate environments:** development, test and production use
  different databases. Tests never touch a live database — they run
  against `tests/fake-db.ts`.
- **TLS:** Neon connections use TLS by default; the connection string
  from Neon includes the TLS parameter. Do not remove it.

## Queries

- **Parameterized queries only.** Every query goes through the Prisma
  client (`src/lib/prisma.ts`). There is no raw SQL in the codebase —
  no `$queryRaw`, no `$executeRaw` (pinned by a test in
  `tests/security/injection-xss-csrf.test.ts`). If a query ever needs
  raw SQL, it must use Prisma's parameterized form, never string
  interpolation.
- **No user input in identifiers.** Table and column names are fixed in
  the schema; user input only ever appears as bound values.
- **Referential integrity** is declared in the schema (relations and
  indexes in `prisma/schema.prisma`); the seed script upserts so a
  re-run cannot duplicate rows.
- **Least data out:** list endpoints paginate (`pageSize` clamped to
  100 in `src/lib/http.ts` `parsePagination`); admin user search
  filters in code over a newest-first read, which is fine at this
  scale and must move to Prisma `where` clauses at volume.

## Migrations

- Migrations live under `prisma/migrations/` and are applied with
  `pnpm exec prisma migrate dev` (local) or `migrate deploy`
  (production). Never edit an applied migration; add a new one.
- Migrations have not yet been run against a live Postgres database —
  the seed and migrations are validated with `prisma validate` and
  `prisma migrate diff` only. Running them for real is part of deploy
  prep (Phase 7), not done yet.

## Backups

- Backups are Neon's: point-in-time recovery and snapshots are a
  Neon feature of the project, not something this app implements.
  `GET /api/admin/health` reports backup status as "not configured"
  until a Neon database actually exists for this project — the status
  is never invented.
- The restore procedure is documented in `backup-recovery-plan.md`
  and has **not yet been tested**. A backup that has never been
  restored is a hope, not a recovery plan.
