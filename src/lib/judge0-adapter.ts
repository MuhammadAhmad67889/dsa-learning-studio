import {
  MAX_OUTPUT_BYTES,
  validateExecutionResult,
  type ExecutionProvider,
  type ExecutionRequest,
  type ExecutionResult,
} from "./execution";

/**
 * Judge0 adapter: the same ExecutionProvider interface, backed by a
 * Judge0 server instead of a local child process.
 *
 * Judge0 is the production path: it runs each submission in its own
 * isolated sandbox, with real CPU, memory, time and output limits, and
 * no network. The local runner (local-runner.ts) is demo-grade and must
 * never be presented as equivalent to this.
 *
 * Not wired in by default. getExecutionProvider() returns this adapter
 * only when EXECUTION_PROVIDER=judge0 and JUDGE0_URL is set; otherwise
 * the app keeps using the local runner. See docs/judge0-deployment.md.
 *
 * Configuration (environment variables, never committed):
 * - JUDGE0_URL — base URL of the Judge0 server, e.g. http://localhost:2358
 * - JUDGE0_API_KEY — optional; sent as X-Auth-Token when set, and never logged
 */

// Judge0 language ids (https://ce.judge0.com/#statuses-and-languages).
const JUDGE0_LANGUAGE_IDS: Record<string, number> = {
  javascript: 63,
  python: 71,
};

/** Judge0 status ids: 1 = queued, 2 = processing, 3+ = finished. */
const JUDGE0_DONE_STATUS_ID = 3;
const JUDGE0_TIMEOUT_STATUS_ID = 5;
const JUDGE0_COMPILE_ERROR_STATUS_ID = 6;

interface Judge0SubmissionResponse {
  token?: string;
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  time?: string | null;
  status?: { id: number; description?: string };
}

function toBase64(text: string): string {
  return Buffer.from(text, "utf8").toString("base64");
}

function fromBase64(value: string | null | undefined): string {
  if (!value) {
    return "";
  }
  return Buffer.from(value, "base64").toString("utf8");
}

export interface Judge0Config {
  baseUrl: string;
  apiKey?: string;
  /** How long to keep polling a submission before giving up. */
  pollTimeoutMs?: number;
  /** The fetch implementation, so tests can substitute a mock. */
  fetchImpl?: typeof fetch;
}

export class Judge0ExecutionProvider implements ExecutionProvider {
  readonly name = "judge0";
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly pollTimeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: Judge0Config) {
    if (!config.baseUrl) {
      throw new Error("JUDGE0_URL is not set. Judge0 cannot run code.");
    }
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.apiKey = config.apiKey;
    this.pollTimeoutMs = config.pollTimeoutMs ?? 10_000;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async run(request: ExecutionRequest): Promise<ExecutionResult> {
    const startedAt = Date.now();
    const languageId = JUDGE0_LANGUAGE_IDS[request.language];
    if (!languageId) {
      return {
        stdout: "",
        stderr: `Unsupported language: ${request.language}.`,
        exitCode: null,
        timedOut: false,
        killed: false,
        runtimeMs: Date.now() - startedAt,
      };
    }
    try {
      const created = await this.createSubmission(request, languageId);
      const finished = await this.waitForResult(created.token ?? "");
      return validateExecutionResult(this.toExecutionResult(finished));
    } catch {
      // A transport failure is not the student's fault. Report it as an
      // execution error with a plain message, never a stack trace.
      return {
        stdout: "",
        stderr:
          "The code execution service is unavailable. Please try again in a moment.",
        exitCode: null,
        timedOut: false,
        killed: false,
        runtimeMs: Date.now() - startedAt,
      };
    }
  }

  private headers(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    // The key is sent, never logged anywhere in this file.
    if (this.apiKey) {
      headers["X-Auth-Token"] = this.apiKey;
    }
    return headers;
  }

  private async createSubmission(
    request: ExecutionRequest,
    languageId: number
  ): Promise<Judge0SubmissionResponse> {
    // wait=true asks Judge0 to hold the request until the run finishes;
    // the adapter still polls below, because a busy server may answer
    // early with a queued token.
    const url =
      `${this.baseUrl}/submissions?base64_encoded=true&wait=true`;
    const response = await this.fetchImpl(url, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        source_code: toBase64(request.code),
        language_id: languageId,
        stdin: toBase64(request.stdin),
        // Judge0's own limits, in seconds and kilobytes.
        cpu_time_limit: Math.max(1, Math.ceil(request.timeLimitMs / 1000)),
        wall_time_limit: Math.max(1, Math.ceil(request.timeLimitMs / 1000)),
        memory_limit: request.memoryLimitMb * 1024,
      }),
    });
    if (!response.ok) {
      throw new Error(`Judge0 rejected the submission (${response.status}).`);
    }
    return (await response.json()) as Judge0SubmissionResponse;
  }

  /** Polls until the submission leaves the queue, or the poll budget ends. */
  private async waitForResult(
    token: string
  ): Promise<Judge0SubmissionResponse> {
    if (!token) {
      throw new Error("Judge0 did not return a submission token.");
    }
    const startedAt = Date.now();
    let delayMs = 200;
    let last: Judge0SubmissionResponse | null = null;
    for (;;) {
      const response = await this.fetchImpl(
        `${this.baseUrl}/submissions/${encodeURIComponent(token)}?base64_encoded=true`,
        { headers: this.headers() }
      );
      if (!response.ok) {
        throw new Error(
          `Judge0 could not report the submission (${response.status}).`
        );
      }
      last = (await response.json()) as Judge0SubmissionResponse;
      const statusId = last.status?.id ?? 0;
      if (statusId >= JUDGE0_DONE_STATUS_ID) {
        return last;
      }
      if (Date.now() - startedAt > this.pollTimeoutMs) {
        // Judge0 never finished in the time allowed: report it as a
        // timeout rather than hanging the student's request forever.
        return {
          ...last,
          status: { id: JUDGE0_TIMEOUT_STATUS_ID, description: "Time Limit Exceeded" },
        };
      }
      // Back off between polls so a busy queue is not hammered.
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      delayMs = Math.min(1000, delayMs * 2);
    }
  }

  private toExecutionResult(
    response: Judge0SubmissionResponse
  ): ExecutionResult {
    const statusId = response.status?.id ?? 0;
    const stdout = fromBase64(response.stdout);
    const compileOutput = fromBase64(response.compile_output);
    const stderr = fromBase64(response.stderr);
    const runtimeMs = response.time
      ? Math.round(Number.parseFloat(response.time) * 1000)
      : 0;
    const combinedStderr =
      statusId === JUDGE0_COMPILE_ERROR_STATUS_ID
        ? compileOutput || stderr || "Compilation failed."
        : stderr;
    return {
      stdout: stdout.slice(0, MAX_OUTPUT_BYTES),
      stderr: combinedStderr.slice(0, MAX_OUTPUT_BYTES),
      exitCode: statusId === 3 ? 0 : 1,
      timedOut: statusId === JUDGE0_TIMEOUT_STATUS_ID,
      killed: false,
      runtimeMs: Number.isFinite(runtimeMs) ? runtimeMs : 0,
    };
  }
}

/** Builds the adapter from the environment. Throws when misconfigured. */
export function createJudge0Provider(
  config?: Partial<Judge0Config>
): Judge0ExecutionProvider {
  const baseUrl = config?.baseUrl ?? process.env.JUDGE0_URL ?? "";
  const apiKey = config?.apiKey ?? process.env.JUDGE0_API_KEY;
  return new Judge0ExecutionProvider({
    baseUrl,
    apiKey,
    pollTimeoutMs: config?.pollTimeoutMs,
    fetchImpl: config?.fetchImpl,
  });
}
