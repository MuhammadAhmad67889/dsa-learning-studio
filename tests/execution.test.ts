import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  MAX_OUTPUT_BYTES,
  validateExecutionResult,
  type ExecutionProvider,
  type ExecutionResult,
} from "../src/lib/execution";
import { localExecutionProvider } from "../src/lib/local-runner";

/**
 * Execution provider tests. The local runner tests run real child
 * processes, but every limit is exercised with a small timeout (at most
 * 500 ms) so the file stays fast.
 */

const RUN_TIMEOUT = 500;

async function runJs(code: string, timeLimitMs = RUN_TIMEOUT): Promise<ExecutionResult> {
  return localExecutionProvider.run({
    code,
    language: "javascript",
    stdin: "",
    timeLimitMs,
    memoryLimitMb: 128,
  });
}

describe("execution result validation", () => {
  it("accepts a well-formed result unchanged", () => {
    const result = validateExecutionResult({
      stdout: "hello\n",
      stderr: "",
      exitCode: 0,
      timedOut: false,
      killed: false,
      runtimeMs: 12,
    });
    expect(result.stdout).toBe("hello\n");
    expect(result.exitCode).toBe(0);
  });

  it("truncates oversized output instead of passing it on", () => {
    const result = validateExecutionResult({
      stdout: "x".repeat(MAX_OUTPUT_BYTES + 100),
      stderr: "",
      exitCode: 0,
      timedOut: false,
      killed: false,
      runtimeMs: 1,
    });
    expect(Buffer.byteLength(result.stdout, "utf8")).toBeLessThanOrEqual(
      MAX_OUTPUT_BYTES
    );
  });

  it("rejects absurd exit codes and runtimes", () => {
    expect(() =>
      validateExecutionResult({
        stdout: "",
        stderr: "",
        exitCode: 999,
        timedOut: false,
        killed: false,
        runtimeMs: 1,
      })
    ).toThrow();
    expect(() =>
      validateExecutionResult({
        stdout: "",
        stderr: "",
        exitCode: 0,
        timedOut: false,
        killed: false,
        runtimeMs: -5,
      })
    ).toThrow();
    expect(() => validateExecutionResult("not an object")).toThrow();
  });
});

describe("provider interface", () => {
  it("a mock provider can stand in for the real runner", async () => {
    const mock: ExecutionProvider = {
      name: "mock",
      run: async () => ({
        stdout: "__DSA_RESULT__ [5, 4, 3, 2, 1]\n",
        stderr: "",
        exitCode: 0,
        timedOut: false,
        killed: false,
        runtimeMs: 3,
      }),
    };
    const result = await mock.run({
      code: "code",
      language: "javascript",
      stdin: "[1, 2, 3, 4, 5]",
      timeLimitMs: 2000,
      memoryLimitMb: 128,
    });
    expect(result.stdout).toContain("__DSA_RESULT__");
    expect(result.exitCode).toBe(0);
  });
});

describe("local runner (JavaScript)", () => {
  it("runs a simple program and returns its stdout", async () => {
    const result = await runJs(`console.log("hello"); console.log(1 + 2);`);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe("hello\n3\n");
    expect(result.timedOut).toBe(false);
    expect(result.killed).toBe(false);
  });

  it("times out an infinite loop", async () => {
    const result = await runJs(`while (true) {}`, 100);
    expect(result.timedOut).toBe(true);
    expect(result.runtimeMs).toBeLessThan(2000);
  });

  it("caps output flooding at 64 KB and kills the process", async () => {
    // Big lines so the cap is reached in a handful of writes, even when
    // the machine is busy running the rest of the suite.
    const result = await runJs(
      `while (true) { console.log("x".repeat(10000)); }`,
      500
    );
    expect(result.killed).toBe(true);
    expect(Buffer.byteLength(result.stdout, "utf8")).toBeLessThanOrEqual(
      MAX_OUTPUT_BYTES
    );
  });

  it("cannot read host files such as /etc/passwd", async () => {
    const result = await runJs(
      `console.log(require("fs").readFileSync("/etc/passwd", "utf8"));`
    );
    expect(result.exitCode).not.toBe(0);
    expect(result.stdout).not.toContain("root:");
    expect(result.stdout).not.toContain("/root");
  });

  it("cannot reach the network, even on localhost", async () => {
    const result = await runJs(
      `fetch("http://127.0.0.1:9/").then(() => console.log("net-ok")).catch(() => console.log("net-blocked"));`
    );
    expect(result.stdout).toContain("net-blocked");
    expect(result.stdout).not.toContain("net-ok");
  });

  it("cannot spawn child processes", async () => {
    const result = await runJs(
      `require("child_process").execSync("echo hi"); console.log("spawn-ok");`
    );
    expect(result.exitCode).not.toBe(0);
    expect(result.stdout).not.toContain("spawn-ok");
  });

  it("does not leak secrets into the child's environment", async () => {
    process.env.DATABASE_URL = "postgres://secret:secret@localhost/db";
    process.env.SESSION_SECRET = "top-secret-value";
    try {
      const result = await runJs(
        `console.log(process.env.DATABASE_URL); console.log(process.env.SESSION_SECRET);`
      );
      expect(result.stdout).toBe("undefined\nundefined\n");
    } finally {
      delete process.env.DATABASE_URL;
      delete process.env.SESSION_SECRET;
    }
  });

  it("deletes its temp directory after the run", async () => {
    const parent = await mkdtemp(join(tmpdir(), "dsa-tmpdir-test-"));
    const previousTmpdir = process.env.TMPDIR;
    process.env.TMPDIR = parent;
    try {
      await runJs(`console.log("clean");`);
      const leftovers = await readdir(parent);
      expect(leftovers).toHaveLength(0);
    } finally {
      if (previousTmpdir === undefined) {
        delete process.env.TMPDIR;
      } else {
        process.env.TMPDIR = previousTmpdir;
      }
      await rm(parent, { recursive: true, force: true });
    }
  });

  it("pipes stdin to the program", async () => {
    const result = await localExecutionProvider.run({
      code: `let data = ""; process.stdin.on("data", (chunk) => (data += chunk)); process.stdin.on("end", () => console.log("got:" + data.trim()));`,
      language: "javascript",
      stdin: "hello-input",
      timeLimitMs: RUN_TIMEOUT,
      memoryLimitMb: 128,
    });
    expect(result.stdout).toBe("got:hello-input\n");
  });
});

describe("local runner (Python)", () => {
  it("runs a simple program and returns its stdout", async () => {
    const result = await localExecutionProvider.run({
      code: `print("hello from python")`,
      language: "python",
      stdin: "",
      timeLimitMs: RUN_TIMEOUT,
      memoryLimitMb: 128,
    });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe("hello from python\n");
  });

  it("times out an infinite loop", async () => {
    const result = await localExecutionProvider.run({
      code: `while True:\n    pass`,
      language: "python",
      stdin: "",
      timeLimitMs: 100,
      memoryLimitMb: 128,
    });
    expect(result.timedOut).toBe(true);
  });

  it("reports a clear error when python is missing", async () => {
    // Removing python3 from PATH makes spawn fail with ENOENT.
    const previousPath = process.env.PATH;
    process.env.PATH = "/nonexistent-dir";
    try {
      const result = await localExecutionProvider.run({
        code: `print("hi")`,
        language: "python",
        stdin: "",
        timeLimitMs: RUN_TIMEOUT,
        memoryLimitMb: 128,
      });
      expect(result.stderr).toContain("Python is not available");
    } finally {
      process.env.PATH = previousPath;
    }
  });
});
