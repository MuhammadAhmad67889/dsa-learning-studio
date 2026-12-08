# Code execution architecture

Dated 2026-12-07. Student-submitted code is untrusted and is the
highest-risk part of this platform. This document states what the
current runner does, what it does not do, and what production needs.

## The seam

- `src/lib/execution.ts` defines the interface: `ExecutionProvider`
  with one method, `run(request)`, plus `validateExecutionResult`,
  which bounds-checks any result before the app trusts it (exit code
  range, runtime range, 64 KB output cap).
- `src/lib/problems.ts` is the only caller: trial runs use visible
  cases only (`runVisibleTests`), submissions run all cases
  (`runProblemTests`) and store a `Submission` row. The harness injects
  stdin as JSON and reads the answer off the `__DSA_RESULT__` marker
  line, so anything else the program prints is not mistaken for the
  answer.
- The provider is picked in `getExecutionProvider`: Judge0 only when
  `EXECUTION_PROVIDER=judge0` and `JUDGE0_URL` are set; otherwise the
  local runner. A request can never flip the provider.

## The local runner (`src/lib/local-runner.ts`) — demo-grade

- Spawns with an argument list, never a shell string. No shell means
  no shell injection from code or input.
- Wall-clock timeout: 2 s default, 5 s hard ceiling
  (`clampTimeLimitMs`); the whole process group is killed on timeout,
  so a runaway program leaves no orphans.
- Output cap: 64 KB combined; the process is killed past it.
- Code cap: 32 KB of source at the API layer.
- Fresh temp directory per run, deleted in `finally` — even on timeout
  or kill.
- Clean environment: only `PATH` is passed to the child. Verified by
  Scenario 5: `process.env` in a run contains no `DATABASE_URL` or
  `SESSION_SECRET`, even when the server process has them set.
- JavaScript runs under Node's `--permission` model, limited to
  reading/writing its own temp directory, with child processes denied.
- Python runs as `python3 -I` (isolated mode: user site-packages and
  `PYTHONPATH` ignored).
- Rate limits: 10 submissions per problem per user per 10 minutes,
  30 per user per minute across all problems, 30 trial runs per user
  per minute.

## What the local runner does NOT do (known gaps)

- **No network isolation — verified 2026-12-07.** A `fetch()` to a
  local test server from inside a run succeeds under Node v24.22.1's
  permission model. The earlier claim that the runner allows no
  network was wrong and has been corrected in `local-runner.ts`.
  The metadata-address fetch fails in this environment only because
  the address is unreachable from the VM, not because the runner
  blocks it. Do not rely on the runner to keep submitted code away
  from internal services or the cloud metadata endpoint.
- **No hard memory cap.** Node's `spawn` has no memory-limit option
  and there is no cgroup around the child. A program can grow memory
  until the machine suffers; only the wall-clock timeout stops it.
- **Python has no permission-model equivalent.** A Python program can
  read world-readable files on the machine. JavaScript is sandboxed
  by `--permission`; Python is not.
- **It runs on the same machine as the app**, as an unprivileged
  user, not in a container. Never run it as root.
- **Output is not trusted.** `validateExecutionResult` bounds-checks
  results, and hidden test cases are masked to pass/fail in every
  response — a submission can never leak a hidden case's expected
  output.

## Threat model for submitted code

Assume the author is adversarial and can submit anything up to 32 KB,
as often as the rate limits allow. The runner must survive: infinite
loops (timeout + group kill), fork bombs (child processes denied for
JavaScript), output floods (64 KB cap + kill), file reads outside the
run directory (permission model for JavaScript; not guaranteed for
Python), secret reads from the environment (clean env), and network
calls (NOT blocked — see above). Scenario 5
(`tests/security/scenario-5-malicious-code.test.ts`) tests each of
these and pins the network gap as a failing control, so the gap stays
visible instead of being forgotten.

## The Judge0 path (production)

- `src/lib/judge0-adapter.ts` implements the same `ExecutionProvider`
  interface against a Judge0 server (language ids, base64
  source/stdin, polling with a timeout, same result validation).
  `docs/judge0-deployment.md` covers deploying Judge0 separately from
  the app, with its own network and resource limits.
- Judge0 is **not deployed**. Until it is, the platform must keep the
  "Demo-grade execution — not production isolation" notice in the UI
  (`src/app/problems/[slug]/page.tsx`) and must not be presented as
  production-safe execution.
