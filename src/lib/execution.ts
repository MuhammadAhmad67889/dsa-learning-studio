import { createJudge0Provider } from "./judge0-adapter";
import { localExecutionProvider } from "./local-runner";

/**
 * Execution service interface: the seam between the problem service and
 * whatever actually runs student code.
 *
 * Today the local runner implements it (demo-grade, see local-runner.ts).
 * A Judge0 deployment implements the same interface later (see
 * judge0-adapter.ts), and the problem service never has to change.
 */

export type ExecutionLanguage = "javascript" | "python";

export const EXECUTION_LANGUAGES: readonly ExecutionLanguage[] = [
  "javascript",
  "python",
];

export function isExecutionLanguage(
  value: unknown
): value is ExecutionLanguage {
  return (
    typeof value === "string" &&
    (EXECUTION_LANGUAGES as readonly string[]).includes(value)
  );
}

export interface ExecutionRequest {
  /** The full program to run: the student's code plus the test harness. */
  code: string;
  language: ExecutionLanguage;
  /** Piped to the program's stdin. Never built into a shell command. */
  stdin: string;
  timeLimitMs: number;
  memoryLimitMb: number;
}

export interface ExecutionResult {
  stdout: string;
  stderr: string;
  /** Null when the process never started or was killed before exiting. */
  exitCode: number | null;
  timedOut: boolean;
  /** True when the runner killed the process for breaking a limit. */
  killed: boolean;
  runtimeMs: number;
}

/** A runner for student code. One method, so providers stay swappable. */
export interface ExecutionProvider {
  readonly name: string;
  run(request: ExecutionRequest): Promise<ExecutionResult>;
}

/** Default wall-clock limit for a run (2 seconds). */
export const DEFAULT_TIME_LIMIT_MS = 2_000;
/** Hard ceiling: no run may ask for more than 5 seconds. */
export const MAX_TIME_LIMIT_MS = 5_000;
/** Smallest time limit the service will accept. */
export const MIN_TIME_LIMIT_MS = 100;
/** Largest combined output a run may produce (64 KB). */
export const MAX_OUTPUT_BYTES = 64 * 1024;
/** Largest program the API accepts (32 KB of source). */
export const MAX_CODE_BYTES = 32 * 1024;

export function clampTimeLimitMs(requestedMs: number): number {
  if (!Number.isFinite(requestedMs)) {
    return DEFAULT_TIME_LIMIT_MS;
  }
  return Math.min(
    MAX_TIME_LIMIT_MS,
    Math.max(MIN_TIME_LIMIT_MS, Math.floor(requestedMs))
  );
}

/**
 * Bounds-checks a result before the rest of the app trusts it. A runner
 * — especially a remote one — can return anything, so absurd values are
 * rejected here instead of flowing into stored submissions or the UI.
 * Oversized output is truncated to the cap rather than dropped, because
 * the first 64 KB is usually the useful part.
 */
export function validateExecutionResult(result: unknown): ExecutionResult {
  if (typeof result !== "object" || result === null) {
    throw new Error("Execution result was not an object.");
  }
  const raw = result as Record<string, unknown>;
  const stdout = typeof raw.stdout === "string" ? raw.stdout : "";
  const stderr = typeof raw.stderr === "string" ? raw.stderr : "";
  const exitCode = raw.exitCode;
  if (
    exitCode !== null &&
    (typeof exitCode !== "number" ||
      !Number.isInteger(exitCode) ||
      exitCode < -128 ||
      exitCode > 255)
  ) {
    throw new Error("Execution result had an invalid exit code.");
  }
  const runtimeMs = raw.runtimeMs;
  if (
    typeof runtimeMs !== "number" ||
    !Number.isFinite(runtimeMs) ||
    runtimeMs < 0 ||
    runtimeMs > 60_000
  ) {
    throw new Error("Execution result had an invalid runtime.");
  }
  if (typeof raw.timedOut !== "boolean" || typeof raw.killed !== "boolean") {
    throw new Error("Execution result had invalid flags.");
  }
  return {
    stdout: truncateToBytes(stdout, MAX_OUTPUT_BYTES),
    stderr: truncateToBytes(stderr, MAX_OUTPUT_BYTES),
    exitCode: exitCode as number | null,
    timedOut: raw.timedOut,
    killed: raw.killed,
    runtimeMs: Math.floor(runtimeMs),
  };
}

function truncateToBytes(text: string, maxBytes: number): string {
  if (Buffer.byteLength(text, "utf8") <= maxBytes) {
    return text;
  }
  // Slice on a byte boundary so a multi-byte character is never split.
  const buffer = Buffer.from(text, "utf8").subarray(0, maxBytes);
  return buffer.toString("utf8");
}

/**
 * Picks the provider for this server. The local runner is the default.
 * Judge0 is used only when the operator has explicitly asked for it and
 * pointed the app at a Judge0 server — flipping the provider is a
 * deployment decision, never something a request can trigger.
 */
export function getExecutionProvider(): ExecutionProvider {
  if (
    process.env.EXECUTION_PROVIDER === "judge0" &&
    process.env.JUDGE0_URL
  ) {
    return createJudge0Provider();
  }
  return localExecutionProvider;
}
