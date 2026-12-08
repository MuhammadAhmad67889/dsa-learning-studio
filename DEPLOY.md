# Deploying DSA Learning Studio

Everything below is a step the owner runs with his own logins. Nothing
here deploys anything by itself: the repo, the Vercel project and the
Neon database do not exist yet, and this guide creates each of them in
order. Run every command from the project directory
(`~/workspace/dsa-learning-studio` on this machine).

What you end up with: the app live on Vercel, backed by a free Neon
Postgres database in Singapore, with the 8 modules / 24 lessons /
24 problems / 24 quizzes seeded.

## 0. What you need before you start

- A GitHub account (MuhammadAhmad67889) — for the repo.
- A Vercel account — for hosting.
- A Neon account — for Postgres.
- `git`, `node`, and `pnpm` on your machine. The project was verified
  with Node v24 and pnpm 12.

## 1. Create the GitHub repo and push

Create the repo on GitHub first (web UI): **New repository**, name
`dsa-learning-studio`, owner `MuhammadAhmad67889`, public or private
as you prefer, and create it **empty** — no README, no `.gitignore`,
no license (the project already has all of those). Then, from the
project directory:

```bash
git init
git add .
git commit -m "DSA Learning Studio: phases 0-7, verified"
git branch -M main
git remote add origin https://github.com/MuhammadAhmad67889/dsa-learning-studio.git
git push -u origin main
```

Check: open `https://github.com/MuhammadAhmad67889/dsa-learning-studio`
and confirm the files are there. `.env` is ignored and is never
pushed; `.env.example` is committed on purpose (the `.gitignore`
un-ignores it), so the next person can see which variables exist.

## 2. Create the Vercel project

1. In the Vercel dashboard: **Add New → Project → Import** the
   `MuhammadAhmad67889/dsa-learning-studio` repo.
2. Framework preset: **Next.js** (Vercel detects this automatically).
3. Root directory: the project root (leave as-is — do not point it at
   a subfolder).
4. Build command: `pnpm build`. Install command: `pnpm install`.
   (Vercel reads the `packageManager` field in `package.json`, so it
   should pick pnpm by itself; if it ever offers npm instead, set
   these two commands explicitly.)
5. Do **not** deploy yet — set the environment variables first (step
   4), because the first deploy without `DATABASE_URL` will start
   with a dead database. You can deploy now and add the variables
   after, but then you must redeploy for them to take effect.

## 3. Create the Neon database

1. In the Neon console: **Create project**, region **Singapore**
   (`ap-southeast-1`), Postgres version default, free tier.
2. Open the project dashboard and copy the connection string. Neon
   shows two forms: a direct string and a **pooled** string (the
   pooled host contains `-pooler`). **Copy the pooled one** — the app
   runs on serverless functions, and pooling is what keeps it from
   opening a new connection per request.
3. Keep the string somewhere safe. It looks like:
   `postgresql://<user>:<password>@<host>-pooler.<region>.neon.tech/<dbname>?sslmode=require`

## 4. Set the Vercel environment variables

In the Vercel project: **Settings → Environment Variables**. Add
these for **Production** (and Preview if you want previews to work
the same way):

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | The pooled Neon connection string from step 3. |
| `SESSION_SECRET` | A fresh random secret. Generate it with `openssl rand -hex 32` and paste the output. Never commit it, never share it. (Reserved secret — see the note in `.env.example`.) |
| `APP_URL` | The Vercel URL of the deployed app, e.g. `https://dsa-learning-studio.vercel.app`. If Vercel gave the project a different URL, use that exact one. Set this after the first deploy if the URL is not known yet, then redeploy. |
| `EXECUTION_PROVIDER` | Leave **unset**. Unset means the built-in local runner. Only set it to `judge0` after a Judge0 deployment exists (step 7). |
| `JUDGE0_URL` / `JUDGE0_API_KEY` | Leave **unset** unless Judge0 is deployed (step 7). |

Check: after saving, every row above shows in the Environment
Variables list for Production.

## 5. Run migrations and seed

From the project directory, with the **same** pooled connection
string from step 3:

```bash
DATABASE_URL="<paste the pooled Neon string>" npx prisma migrate deploy
```

This applies `prisma/migrations/0001_init/migration.sql` (17 tables,
19 foreign keys, 42 indexes). It is the first command in this guide
that touches a live database — everything before it ran without one.

Then seed the curriculum (8 modules, 24 lessons, 24 problems, 24
quizzes, 120 test cases, 120 quiz questions):

```bash
DATABASE_URL="<paste the pooled Neon string>" pnpm db:seed
```

The seed only creates a demo login if you ask for it. To include
one, add both variables to the same command:

```bash
SEED_DEMO=true DEMO_PASSWORD="<choose a strong password>" DATABASE_URL="<...>" pnpm db:seed
```

That creates `demo@example.com` (role `STUDENT`, email already
verified). The password is hashed at seed time and is never stored
in the repo. If you do not want a demo login on the live site, skip
`SEED_DEMO`/`DEMO_PASSWORD` — the curriculum seeds either way.

Check: the seed prints `Seeded 8 modules.` If it prints an error
instead, the connection string is wrong or the database is not
reachable — fix the string and run the migrate command again
(`migrate deploy` is safe to re-run; it skips migrations already
applied).

## 6. Deploy and verify

1. In Vercel, deploy (or redeploy, if you deployed before setting
   the variables). Wait for the build to finish green.
2. Open `<your Vercel URL>/api/health`. Expect exactly:
   `{"status":"ok","database":"up"}`. If it says `"down"`, the app
   is running but cannot reach the database — re-check
   `DATABASE_URL` in Vercel and redeploy.
3. Walk through the app as a real user:
   - Open the home page — the 8-module course outline lists.
   - Register a new account, then sign in.
   - Open a lesson (`/lessons/arrays-and-strings/arrays-the-basics`),
     step through it, and mark it complete — the dashboard streak
     and progress update.
   - Open its problem (`/problems/reverse-an-array`), run the
     visible tests, then submit — the result lists pass/fail per
     test case (hidden cases show only pass/fail, never their data).
   - Take the lesson quiz — the score is computed on the server and
     explanations appear only after you submit.
   - Open `/achievements` — earned achievements show with dates,
     locked ones with a progress hint.
4. Make the first admin (the seed creates every user as `STUDENT`,
   and the admin pages refuse non-admins, so there is no way to
   promote yourself from inside the app yet). Connect to the Neon
   database and run:

   ```sql
   UPDATE "User" SET role = 'ADMIN' WHERE email = 'you@example.com';
   ```

   Replace `you@example.com` with the email of the account you
   registered in step 3. Two ways to run it:
   - **Neon SQL Editor** (in the Neon console, no install needed):
     paste the statement and run it. It reports `UPDATE 1`.
   - **psql** (if installed):
     `psql "<paste the pooled Neon string>" -c "UPDATE \"User\" SET role = 'ADMIN' WHERE email = 'you@example.com';"`
   - Or open **Prisma Studio** (`DATABASE_URL="<...>" npx prisma studio`),
     open the `User` table, and change the `role` cell to `ADMIN`.
5. Sign out and back in as that user, then open `/admin`. Expect the
   security dashboard: user counts, sessions, failed logins, audit
   events. Do **not** demote the only admin — the API refuses it,
   so always promote a second admin before removing the first.

## 7. Known gaps to decide on

These are open decisions, not bugs. Nothing below blocks the deploy.

- **Email provider (verification / reset emails are undelivered).**
  Verification codes and password-reset tokens are generated and
  stored, but no email provider is connected, so no email is ever
  sent. The pages say so on screen. Until a provider is connected:
  users can register and sign in (email verification is not forced),
  and password reset works only by pasting a token — which is
  printed to the server log in development only, never in
  production. Decide on a provider (e.g. Resend, free tier) when
  real users need email.
- **Judge0 (code execution is demo-grade until it is deployed).**
  The built-in runner executes submissions in a child process with
  time/output limits, but it has **no network isolation** — code run
  inside it can reach the network — and no hard memory cap, and
  Python can read world-readable host files. The UI says so plainly.
  For production-grade isolation, deploy Judge0 (see
  `docs/judge0-deployment.md`) and then set `EXECUTION_PROVIDER`
  to `judge0` plus `JUDGE0_URL` / `JUDGE0_API_KEY` in Vercel.
  Until then, treat the runner as a demo: do not run code you do
  not trust here.
- **First admin.** Covered in step 6.4 — it is a one-time SQL step,
  by design, because no admin exists to approve the first one.

## After the deploy

- **Backups:** Neon free tier keeps backups on its side; a restore
  has never been tested for this project. See
  `docs/security/backup-recovery-plan.md` before relying on it.
- **Rate limiting is single-instance.** The limiter keeps state in
  process memory. That is fine on Vercel's default single-instance
  setup; if the deployment ever scales to several instances, it
  needs a shared store (e.g. Redis) behind the same interface.
- **CSP allows `unsafe-inline`.** Next.js renders inline scripts
  and styles for hydration, so a strict `'self'`-only policy would
  block the app's own pages. A per-request nonce policy is the
  stricter follow-up.
- **Dependency audit:** `pnpm audit` reports 2 high vulnerabilities,
  both transitive via Prisma CLI/config packages (build-time tooling
  only, not the runtime path). The fix is a deliberate Prisma
  upgrade, not done here — see `SECURITY.md`.
- **Live verification after deploy is still owed.** The checks in
  step 6 are the first time any of this runs against a real
  database. If any of them fails, the failure is real — do not work
  around it by editing the seed or the tests.
