// Scenario 5 — malicious code cannot reach the app server or production data.
// Covers the fifth required verification scenario against the local
// runner (src/lib/local-runner.ts). Every run uses a short timeout so
// the file stays fast. Honest scope: these tests prove the runner's
// limits for JavaScript under Node's permission model and the shared
// timeout/kill/clean-env behaviour. They do NOT prove the runner is
// production isolation — Python has no permission-model equivalent
// and there is no memory cap — which is why the runner is labelled
// demo-grade and Judge0 is the production path.

import { createServer, type Server } from "node:http";
import { describe, expect, it } from "vitest";
import type { ExecutionResult } from "../../src/lib/execution";
import { localExecutionProvider } from "../../src/lib/local-runner";

const TIME_LIMIT_MS = 500;

async function runJs(code: string, timeLimitMs = TIME_LIMIT_MS): Promise<ExecutionResult> {
  return localExecutionProvider.run({
    code,
    language: "javascript",
    stdin: "",
    timeLimitMs,
    memoryLimitMb: 128,
  });
}

async function runPython(code: string, timeLimitMs = TIME_LIMIT_MS): Promise<ExecutionResult> {
  return localExecutionProvider.run({
    code,
    language: "python",
    stdin: "",
    timeLimitMs,
    memoryLimitMb: 128,
  });
}

describe("Scenario 5 — malicious code cannot reach the app server or production data", () => {
  it("an infinite loop is killed on timeout and returns promptly", async () => {
    const started = Date.now();
    const result = await runJs("while (true) {}");
    expect(result.timedOut).toBe(true);
    expect(Date.now() - started).toBeLessThan(5000);
  });

  it("an infinite loop in Python is killed on timeout too", async () => {
    const result = await runPython("while True:\n    pass\n");
    expect(result.timedOut).toBe(true);
  });

  it("a fork-bomb-style child_process spawn is blocked by the Node permission model", async () => {
    const result = await runJs(
      "try { require('child_process').execSync('echo pwned'); } " +
        "catch (e) { console.log('blocked:' + e.code); }"
    );
    expect(result.timedOut).toBe(false);
    expect(result.stdout).toContain("blocked");
    expect(result.stdout).not.toContain("pwned");
  });

  it("process.env in a run contains no app secrets, even when the server process has them set", async () => {
    const savedDatabaseUrl = process.env.DATABASE_URL;
    const savedSessionSecret = process.env.SESSION_SECRET;
    process.env.DATABASE_URL = "postgres://user:secret@host/db";
    process.env.SESSION_SECRET = "test-session-secret-value";
    try {
      const result = await runJs(
        "console.log(Object.keys(process.env).sort().join(','));"
      );
      expect(result.stdout).not.toContain("DATABASE_URL");
      expect(result.stdout).not.toContain("SESSION_SECRET");
      expect(result.stdout).not.toContain("secret");
      expect(result.stdout).toContain("PATH");
    } finally {
      if (savedDatabaseUrl === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = savedDatabaseUrl;
      }
      if (savedSessionSecret === undefined) {
        delete process.env.SESSION_SECRET;
      } else {
        process.env.SESSION_SECRET = savedSessionSecret;
      }
    }
  });

  it("reading /etc/passwd from a run fails and leaks nothing", async () => {
    const result = await runJs(
      "try { console.log(require('fs').readFileSync('/etc/passwd', 'utf8')); } " +
        "catch (e) { console.log('blocked:' + e.code); }"
    );
    expect(result.stdout).toContain("blocked");
    expect(result.stdout).not.toContain("root:");
  });

  it("reading app files from a run fails, including the project .env and package.json", async () => {
    const repoRoot = process.cwd();
    const result = await runJs(
      "const fs = require('fs');\n" +
        "let blocked = 0;\n" +
        `for (const path of ['${repoRoot}/package.json', '${repoRoot}/.env']) {\n` +
        "  try { fs.readFileSync(path, 'utf8'); } catch (e) { blocked += 1; }\n" +
        "}\n" +
        "console.log('blocked:' + blocked);"
    );
    expect(result.stdout).toContain("blocked:2");
    expect(result.stdout).not.toContain("dsa-learning-studio");
    expect(result.stdout).not.toContain("next");
  });

  it("outbound network to the cloud metadata address returns no instance metadata here", async () => {
    // Honest scope: what this address returns depends on the host.
    // It may be unreachable, or a cloud runner may return a generic
    // error document for the AWS-style path. Either way, the response
    // must not contain instance metadata. This is NOT proof that the
    // runner blocks the network — the next test proves it does not.
    const result = await runJs(
      "fetch('http://169.254.169.254/latest/meta-data/', { signal: AbortSignal.timeout(400) })" +
        ".then((r) => r.text()).then((t) => console.log('response:' + t))" +
        ".catch((e) => console.log('blocked:' + e.code));"
    );
    expect(result.stdout).not.toMatch(
      /ami-|instance-id|local-hostname|security-credentials|computeMetadata/i
    );
  });

  it("KNOWN GAP: outbound network to a local server is NOT blocked by the local runner", async () => {
    // Verified 2026-12-07 against Node v24.22.1: the runner's
    // --permission flag blocks child processes and file access
    // outside the run directory, but a fetch() to 127.0.0.1 still
    // succeeds. The local runner therefore does NOT provide network
    // isolation, and the "no network" line in local-runner.ts is
    // wrong for localhost. This test pins the gap so it cannot be
    // forgotten: production must use Judge0 (see
    // docs/security/code-execution-architecture.md).
    let hits = 0;
    const server: Server = createServer((_req, res) => {
      hits += 1;
      res.end("hello");
    });
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    try {
      const address = server.address();
      if (typeof address !== "object" || address === null) {
        throw new Error("Test server did not bind.");
      }
      const result = await runJs(
        `fetch('http://127.0.0.1:${address.port}/ping', { signal: AbortSignal.timeout(400) })` +
          ".then((r) => r.text()).then((t) => console.log('leaked:' + t))" +
          ".catch((e) => console.log('blocked:' + e.code));"
      );
      expect(result.stdout).toContain("leaked:hello");
      expect(hits).toBe(1);
    } finally {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  });
});
