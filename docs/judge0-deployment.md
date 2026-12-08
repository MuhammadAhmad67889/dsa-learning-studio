# Judge0 deployment — the production path for code execution

The app ships with a demo-grade local runner: student code runs as a
child process on the same server as the app, with a time limit, an
output cap, a clean environment and (for JavaScript) Node's permission
model. That is enough for learning, but it is not production isolation:
it cannot hard-cap memory use, Python has no equivalent of Node's
permission model, and the code runs on the same machine as the app and
its database.

Judge0 is the production path. It runs each submission in its own
isolated sandbox, with real CPU, memory, time and output limits, and no
network. The app already speaks to it: `src/lib/judge0-adapter.ts`
implements the same `ExecutionProvider` interface as the local runner,
so swapping providers changes no problem or submission code.

## How the switch works

`getExecutionProvider()` (in `src/lib/execution.ts`) returns the local
runner unless both of these are set:

```bash
EXECUTION_PROVIDER=judge0
JUDGE0_URL=http://localhost:2358   # or wherever Judge0 listens
JUDGE0_API_KEY=...                # optional; only if your Judge0 requires one
```

With those set, every run and submit goes through Judge0. Without
them, the app keeps using the local runner. Nothing else changes: the
same time limits, output caps, rate limits and hidden-test masking
apply either way.

## Running Judge0 with Docker

Judge0 publishes a ready-made setup. On a machine with Docker and
Docker Compose installed:

```bash
git clone https://github.com/judge0/judge0.git
cd judge0
# The repo ships a docker-compose.yml that starts the API, a worker,
# Redis and a database. Start it:
docker compose up -d
```

Wait for the API to answer before pointing the app at it:

```bash
curl http://localhost:2358/about
```

Judge0 listens on port 2358 by default. The default setup has no API
key; if you enable one, set `JUDGE0_API_KEY` to the same value and keep
it in the app's environment variables (Vercel dashboard, or a `.env`
file that is never committed). Never log the key, and never put it in
client-side code — the adapter only sends it server-side.

Note: Judge0 itself needs a host that can run Docker. That is a
separate piece of infrastructure from the Vercel app, and it is the
reason the local runner exists at all: the app works without it, and
grows into it when the host is ready.

## What to check after switching

1. Run one problem end to end as a student: a correct solution passes
   all cases, a wrong one fails, and a hidden case still shows only
   pass/fail in the response.
2. Submit an infinite loop: Judge0 reports the time limit, and the
   submission is recorded as TIMEOUT.
3. Check the Judge0 logs for the submissions, and confirm no
   `JUDGE0_API_KEY` value appears in any app log.
4. Confirm the app's own rate limits still hold (10 submissions per
   problem per user per 10 minutes, 30 per user per minute).

## What the local runner must never be used for

- Never run it as root. It must run as an unprivileged user.
- Never present it as secure isolation, in the UI, in docs, or to
  users. The UI says "Demo-grade execution — not production isolation"
  and that wording must stay.
- Never use it for untrusted code at any real scale, or on a machine
  that holds production data. If the app ever serves code execution to
  the open internet, Judge0 (or an equivalent sandbox) is required
  first.
- Never pass secrets to the child process. The local runner only passes
  `PATH`; keep it that way.
