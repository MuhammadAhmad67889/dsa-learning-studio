import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  clampTimeLimitMs,
  MAX_OUTPUT_BYTES,
  validateExecutionResult,
  type ExecutionProvider,
  type ExecutionRequest,
  type ExecutionResult,
} from "./execution";

/**
 * Demo-grade execution — not production isolation.
 *
 * Runs student code as a child process on this server, with:
 * - no shell (spawn with an argument list, never a command string);
 * - a wall-clock timeout (default 2s, hard ceiling 5s);
 * - a 64 KB combined output cap (the process is killed past it);
 * - a fresh temp directory per run, deleted afterwards;
 * - a clean environment (only PATH; no DATABASE_URL, no session secret);
 * - for JavaScript, Node's permission model: the process may only read
 *   and write inside its own temp directory, and may not spawn child
 *   processes.
 *
 * KNOWN GAP (verified 2026-12-07, Node v24.22.1): the permission model
 * does NOT block outbound network from the run — a fetch() to a local
 * server succeeds. The earlier claim that the runner allows no network
 * was wrong. Treat the runner as having no network isolation at all.
 *
 * What it does NOT do, and why it is demo-grade:
 * - it cannot hard-cap memory use (RSS). Node's spawn has no memory
 *   limit option, and there is no cgroup around the child.
 * - Python has no equivalent of Node's permission model, so a Python
 *   program can still read world-readable files on this machine.
 * - it runs on the same machine as the app, not in a sandbox or a
 *   container, and must run as an unprivileged user.
 *
 * A production deployment must use Judge0 (see judge0-adapter.ts and
 * docs/judge0-deployment.md). Never present this runner as secure
 * isolation, and never run it as root.
 */

const RUN_DIR_PREFIX = "dsa-run-";
const SOLUTION_FILENAME: Record<string, string> = {
  javascript: "solution.js",
  python: "solution.py",
};

/** The only environment variables a run may see. */
function childEnv(): Record<string, string> {
  return {
    PATH: process.env.PATH ?? "/usr/local/bin:/usr/bin:/bin",
  };
}

/** The command line for a language. Null when the language is unknown. */
function commandFor(
  request: ExecutionRequest,
  runDir: string
): { command: string; args: string[] } | null {
  const file = join(runDir, SOLUTION_FILENAME[request.language]);
  if (request.language === "javascript") {
    // Node's permission model: file access is limited to the run's own
    // temp directory, and child processes and network access are denied.
    // The glob is how Node is told "this directory and everything in it".
    return {
      command: process.execPath,
      args: [
        "--permission",
        `--allow-fs-read=${runDir}/*`,
        `--allow-fs-write=${runDir}/*`,
        file,
      ],
    };
  }
  if (request.language === "python") {
    // -I is isolated mode: user site-packages and PYTHONPATH are ignored,
    // so the program cannot pull in code from outside its temp directory.
    return { command: "python3", args: ["-I", file] };
  }
  return null;
}

function errorResult(message: string): ExecutionResult {
  return {
    stdout: "",
    stderr: message,
    exitCode: null,
    timedOut: false,
    killed: false,
    runtimeMs: 0,
  };
}

/** Kills the whole process group, falling back to the single process. */
function killTree(child: ChildProcess): void {
  if (child.pid !== undefined) {
    try {
      process.kill(-child.pid, "SIGKILL");
      return;
    } catch {
      // The group may already be gone; fall through to the single pid.
    }
  }
  try {
    child.kill("SIGKILL");
  } catch {
    // Already dead; nothing left to kill.
  }
}

export class LocalExecutionProvider implements ExecutionProvider {
  readonly name = "local";

  async run(request: ExecutionRequest): Promise<ExecutionResult> {
    const timeLimitMs = clampTimeLimitMs(request.timeLimitMs);
    if (!(request.language in SOLUTION_FILENAME)) {
      return errorResult(`Unsupported language: ${request.language}.`);
    }
    const startedAt = Date.now();
    const runDir = await mkdtemp(join(tmpdir(), RUN_DIR_PREFIX));
    try {
      const file = join(runDir, SOLUTION_FILENAME[request.language]);
      await writeFile(file, request.code, "utf8");
      const result = await this.runInDir(request, runDir, timeLimitMs);
      return validateExecutionResult({
        ...result,
        runtimeMs: Date.now() - startedAt,
      });
    } finally {
      // Always clean up, even when the run timed out or was killed.
      await rm(runDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  private runInDir(
    request: ExecutionRequest,
    runDir: string,
    timeLimitMs: number
  ): Promise<ExecutionResult> {
    const startedAt = Date.now();
    const command = commandFor(request, runDir);
    if (!command) {
      return Promise.resolve(errorResult("Unsupported language."));
    }
    return new Promise((resolve) => {
      let stdout = "";
      let stderr = "";
      let stdoutBytes = 0;
      let stderrBytes = 0;
      let timedOut = false;
      let killed = false;
      let settled = false;

      const child: ChildProcess = spawn(command.command, command.args, {
        cwd: runDir,
        // The allow-list env is a plain record; the cast is only to
        // satisfy the spawn signature, which expects ProcessEnv.
        env: childEnv() as NodeJS.ProcessEnv,
        // Detached so the whole process group can be killed on timeout;
        // a runaway program must not leave orphaned children behind.
        detached: true,
        stdio: ["pipe", "pipe", "pipe"],
      });

      const finish = (result: ExecutionResult): void => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve(result);
      };

      const timer = setTimeout(() => {
        timedOut = true;
        killTree(child);
      }, timeLimitMs);
      // The timer must not keep the server process alive on its own.
      timer.unref?.();

      const append = (
        chunk: Buffer,
        field: "stdout" | "stderr"
      ): void => {
        const text = chunk.toString("utf8");
        if (field === "stdout") {
          stdoutBytes += Buffer.byteLength(text, "utf8");
          stdout += text;
          if (stdoutBytes > MAX_OUTPUT_BYTES) {
            killed = true;
            stdout = stdout.slice(0, MAX_OUTPUT_BYTES);
            killTree(child);
          }
        } else {
          stderrBytes += Buffer.byteLength(text, "utf8");
          stderr += text;
          if (stderrBytes > MAX_OUTPUT_BYTES) {
            killed = true;
            stderr = stderr.slice(0, MAX_OUTPUT_BYTES);
            killTree(child);
          }
        }
      };

      child.stdout?.on("data", (chunk: Buffer) => append(chunk, "stdout"));
      child.stderr?.on("data", (chunk: Buffer) => append(chunk, "stderr"));

      child.on("error", (error: NodeJS.ErrnoException) => {
        // ENOENT means the interpreter is missing (python3 not
        // installed). That is an environment problem, not a crash in the
        // student's code, so say so plainly instead of failing oddly.
        if (error.code === "ENOENT") {
          const name =
            request.language === "python" ? "Python" : request.language;
          finish(
            errorResult(
              `${name} is not available in this environment. Try JavaScript instead.`
            )
          );
          return;
        }
        finish(
          errorResult(
            `Could not start the ${request.language} runner: ${error.message}`
          )
        );
      });

      child.on("close", (exitCode) => {
        finish({
          stdout,
          stderr,
          exitCode,
          timedOut,
          killed,
          runtimeMs: Date.now() - startedAt,
        });
      });

      // Input goes through stdin only — never interpolated into a command.
      try {
        child.stdin?.write(request.stdin);
        child.stdin?.end();
      } catch {
        // The process may have exited before stdin was written; the
        // close handler settles the run.
      }
      child.stdin?.on("error", () => undefined);
    });
  }
}

/** The shared local runner. Stateless, so one instance serves the app. */
export const localExecutionProvider = new LocalExecutionProvider();
