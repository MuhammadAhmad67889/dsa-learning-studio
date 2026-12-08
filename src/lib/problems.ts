import type { SubmissionStatus } from "@prisma/client";
import { logAudit } from "./audit";
import type { ProblemsDb } from "./db";
import {
  clampTimeLimitMs,
  isExecutionLanguage,
  MAX_CODE_BYTES,
  validateExecutionResult,
  type ExecutionLanguage,
  type ExecutionProvider,
} from "./execution";
import { NotFoundError } from "./lessons";
import { TokenBucketRateLimiter } from "./rate-limit";
import { ForbiddenError, hasRole, type RoleHolder } from "./rbac";
import { ValidationError } from "./validate";

/**
 * Problem service: reading problems, running code against test cases,
 * and recording submissions.
 *
 * Two rules shape everything here:
 * - hidden test cases never leave the server. Read paths return visible
 *   cases only, and run/submit responses mask hidden cases to pass/fail.
 * - submitted code is user content. It is stored on the submission row
 *   (the student owns it) but never written to logs or audit metadata.
 */

/** API-facing submission outcome. Stored rows use the Prisma enum. */
export type SubmissionOutcome = "PASSED" | "FAILED" | "ERROR" | "TIMEOUT";

const STORED_STATUS: Record<SubmissionOutcome, SubmissionStatus> = {
  PASSED: "ACCEPTED",
  FAILED: "WRONG_ANSWER",
  ERROR: "RUNTIME_ERROR",
  TIMEOUT: "TIME_LIMIT_EXCEEDED",
};

const API_STATUS: Record<string, SubmissionOutcome | "PENDING" | "RUNNING"> = {
  ACCEPTED: "PASSED",
  WRONG_ANSWER: "FAILED",
  RUNTIME_ERROR: "ERROR",
  TIME_LIMIT_EXCEEDED: "TIMEOUT",
  COMPILE_ERROR: "ERROR",
  MEMORY_LIMIT_EXCEEDED: "ERROR",
  PENDING: "PENDING",
  RUNNING: "RUNNING",
};

/** Rate limits for submissions: 10 per problem per user per 10 minutes,
 * plus 30 per user per minute across all problems. */
export const SUBMISSION_PER_PROBLEM_LIMIT = { limit: 10, windowMs: 10 * 60 * 1000 };
export const SUBMISSION_GLOBAL_LIMIT = { limit: 30, windowMs: 60 * 1000 };
/** Trial runs are cheaper than submissions but still bounded per user. */
export const RUN_GLOBAL_LIMIT = { limit: 30, windowMs: 60 * 1000 };

/** The shared submission limiter for the running server. Tests pass
 * their own instance so one test cannot starve another. */
export const submissionRateLimiter = new TokenBucketRateLimiter();

export class RateLimitError extends Error {
  readonly status = 429;
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super(
      `Too many submissions. Please wait ${retryAfterSeconds} seconds and try again.`
    );
    this.name = "RateLimitError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface VisibleTestCase {
  input: string;
  expectedOutput: string;
  order: number;
}

export interface ProblemDetail {
  slug: string;
  title: string;
  description: string;
  difficulty: string;
  starterCode: string;
  language: string;
  timeLimitMs: number;
  memoryLimitMb: number;
  lesson: { slug: string; title: string };
  module: { slug: string; title: string };
  visibleTestCases: VisibleTestCase[];
}

export interface CaseResult {
  order: number;
  isHidden: boolean;
  passed: boolean;
  /** Only present for visible cases: hidden cases show pass/fail only. */
  input?: string;
  expectedOutput?: string;
  actualOutput?: string;
  /** Plain-language reason when a case did not pass (visible cases only
   * carry the detail; hidden cases get a generic reason). */
  error?: string;
}

export interface RunResult {
  problemSlug: string;
  passedCount: number;
  totalCount: number;
  runtimeMs: number;
  results: CaseResult[];
}

export interface SubmitResult extends RunResult {
  submissionId: string;
  status: SubmissionOutcome;
}

export interface SubmissionSummary {
  id: string;
  status: SubmissionOutcome | "PENDING" | "RUNNING";
  language: string;
  runtimeMs: number | null;
  createdAt: string;
  code: string;
}

export interface SubmissionList {
  submissions: SubmissionSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface ProblemRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  difficulty: string;
  starterCode: string;
  language: string;
  timeLimitMs: number;
  memoryLimitMb: number;
  lesson?: { slug: string; title: string; module?: { slug: string; title: string } };
  testCases?: TestCaseRow[];
}

interface TestCaseRow {
  id: string;
  input: string;
  expectedOutput: string;
  isHidden: boolean;
  order: number;
}

function checkLimit(
  limiter: TokenBucketRateLimiter,
  key: string,
  limit: number,
  windowMs: number
): void {
  const result = limiter.check(key, limit, windowMs);
  if (!result.allowed) {
    throw new RateLimitError(result.retryAfterSeconds);
  }
}

/** The marker line the harness prints its answer on, so the service can
 * tell the answer apart from anything the student's code printed. */
export const RESULT_MARKER = "__DSA_RESULT__";

function extractResult(stdout: string): string | null {
  for (const line of stdout.split("\n")) {
    if (line.startsWith(RESULT_MARKER)) {
      return line.slice(RESULT_MARKER.length).trim();
    }
  }
  return null;
}

/** Compares an answer with the expected output. JSON values compare by
 * value (so "[5,4,3]" matches "[5, 4, 3]"); anything else compares as
 * text after trimming and normalizing line endings. */
export function outputsMatch(actual: string, expected: string): boolean {
  const normalizedActual = actual.replace(/\r\n/g, "\n").trim();
  const normalizedExpected = expected.replace(/\r\n/g, "\n").trim();
  try {
    const actualValue: unknown = JSON.parse(normalizedActual);
    const expectedValue: unknown = JSON.parse(normalizedExpected);
    return deepEqual(actualValue, expectedValue);
  } catch {
    return normalizedActual === normalizedExpected;
  }
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }
  if (typeof a !== typeof b || a === null || b === null) {
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    return a.every((item, index) => deepEqual(item, b[index]));
  }
  if (typeof a === "object") {
    const aEntries = Object.entries(a as Record<string, unknown>);
    const bRecord = b as Record<string, unknown>;
    return (
      aEntries.length === Object.keys(bRecord).length &&
      aEntries.every(([key, value]) => deepEqual(value, bRecord[key]))
    );
  }
  return false;
}

/**
 * Appends the test harness to the student's code. The harness reads one
 * JSON value from stdin, calls the exported function (JavaScript) or the
 * solve() function (Python), and prints the answer on the marker line.
 * The function is picked by arity: a function that takes two arguments
 * receives the input spread as arguments, a one-argument function gets
 * the whole input as a single value.
 */
export function buildHarnessProgram(
  language: ExecutionLanguage,
  code: string
): string {
  if (language === "javascript") {
    return `${code}
;(async () => {
  try {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const exported = module.exports;
    const solve = typeof exported === "function"
      ? exported
      : Object.values(exported).find((value) => typeof value === "function");
    if (typeof solve !== "function") {
      throw new Error("Your code must export a function (module.exports = yourFunction).");
    }
    const args = Array.isArray(input) && solve.length > 1 ? input : [input];
    const answer = await solve(...args);
    process.stdout.write("${RESULT_MARKER} " + JSON.stringify(answer === undefined ? null : answer) + "\\n");
  } catch (error) {
    process.stderr.write("Harness error: " + (error instanceof Error ? error.message : String(error)) + "\\n");
    process.exitCode = 1;
  }
})();
`;
  }
  return `${code}

# Test harness added by the platform: reads one JSON value from stdin,
# calls solve(), and prints the answer on the marker line.
import sys as _dsa_sys
import json as _dsa_json
import inspect as _dsa_inspect


def _dsa_main():
    try:
        value = _dsa_json.loads(_dsa_sys.stdin.read())
        solve = globals().get("solve")
        if not callable(solve):
            raise ValueError("Your Python code must define a function named solve(...).")
        params = len(_dsa_inspect.signature(solve).parameters)
        args = value if isinstance(value, list) and params > 1 else [value]
        answer = solve(*args)
        _dsa_sys.stdout.write("${RESULT_MARKER} " + _dsa_json.dumps(answer, default=str) + "\\n")
    except Exception as error:
        _dsa_sys.stderr.write("Harness error: " + str(error) + "\\n")
        _dsa_sys.exit(1)


_dsa_main()
`;
}

function truncate(text: string, maxChars: number): string {
  return text.length > maxChars ? text.slice(0, maxChars) : text;
}

/** Validates code and language before anything runs. */
export function validateSubmissionInput(
  code: unknown,
  language: unknown
): { code: string; language: ExecutionLanguage } {
  if (typeof code !== "string" || code.trim().length === 0) {
    throw new ValidationError(["code is required."]);
  }
  if (Buffer.byteLength(code, "utf8") > MAX_CODE_BYTES) {
    throw new ValidationError([
      `code must be at most ${MAX_CODE_BYTES / 1024} KB.`,
    ]);
  }
  if (!isExecutionLanguage(language)) {
    throw new ValidationError([
      "language must be javascript or python.",
    ]);
  }
  return { code, language };
}

async function loadProblemBySlug(
  db: ProblemsDb,
  slug: string
): Promise<ProblemRow> {
  const row = (await db.problem.findUnique({
    where: { slug },
    include: {
      testCases: { orderBy: { order: "asc" } },
      lesson: { include: { module: true } },
    },
  })) as unknown as ProblemRow | null;
  if (!row) {
    throw new NotFoundError("That problem does not exist.");
  }
  return row;
}

async function loadProblemById(
  db: ProblemsDb,
  problemId: string
): Promise<ProblemRow> {
  const row = (await db.problem.findUnique({
    where: { id: problemId },
    include: {
      testCases: { orderBy: { order: "asc" } },
      lesson: { include: { module: true } },
    },
  })) as unknown as ProblemRow | null;
  if (!row) {
    throw new NotFoundError("That problem does not exist.");
  }
  return row;
}

/** The problem with hidden test cases removed, for readers and the page. */
export function toProblemDetail(row: ProblemRow): ProblemDetail {
  const lesson = row.lesson ?? { slug: "", title: "" };
  const moduleInfo = lesson.module ?? { slug: "", title: "" };
  const visibleTestCases = (row.testCases ?? [])
    .filter((testCase) => !testCase.isHidden)
    .sort((a, b) => a.order - b.order)
    .map((testCase) => ({
      input: testCase.input,
      expectedOutput: testCase.expectedOutput,
      order: testCase.order,
    }));
  return {
    slug: row.slug,
    title: row.title,
    description: row.description,
    difficulty: row.difficulty,
    starterCode: row.starterCode,
    language: row.language,
    timeLimitMs: row.timeLimitMs,
    memoryLimitMb: row.memoryLimitMb,
    lesson: { slug: lesson.slug, title: lesson.title },
    module: { slug: moduleInfo.slug, title: moduleInfo.title },
    visibleTestCases,
  };
}

export async function getProblemBySlug(
  db: ProblemsDb,
  slug: string
): Promise<ProblemDetail> {
  const row = await loadProblemBySlug(db, slug);
  return toProblemDetail(row);
}

interface InternalCaseResult extends CaseResult {
  runtimeMs: number;
  /** Full output for storage; stripped before anything reaches the client. */
  rawStdout: string;
  rawStderr: string;
}

/** Runs the code against the given cases, one at a time, in order. */
async function executeAgainstCases(
  provider: ExecutionProvider,
  problem: ProblemRow,
  cases: TestCaseRow[],
  code: string,
  language: ExecutionLanguage
): Promise<InternalCaseResult[]> {
  const program = buildHarnessProgram(language, code);
  const timeLimitMs = clampTimeLimitMs(problem.timeLimitMs);
  const results: InternalCaseResult[] = [];
  for (const testCase of cases) {
    const raw = await provider.run({
      code: program,
      language,
      stdin: testCase.input,
      timeLimitMs,
      memoryLimitMb: problem.memoryLimitMb,
    });
    const result = validateExecutionResult(raw);
    const base = {
      order: testCase.order,
      isHidden: testCase.isHidden,
      runtimeMs: result.runtimeMs,
      rawStdout: result.stdout,
      rawStderr: result.stderr,
    };
    if (result.timedOut) {
      results.push({
        ...base,
        passed: false,
        error: "Time limit exceeded.",
      });
      continue;
    }
    if (result.killed) {
      results.push({
        ...base,
        passed: false,
        error: "Output exceeded the 64 KB limit.",
      });
      continue;
    }
    if (result.exitCode !== 0) {
      results.push({
        ...base,
        passed: false,
        error: firstErrorLine(result.stderr),
      });
      continue;
    }
    const answer = extractResult(result.stdout);
    if (answer === null) {
      results.push({
        ...base,
        passed: false,
        error: "Your code did not produce an answer.",
      });
      continue;
    }
    const passed = outputsMatch(answer, testCase.expectedOutput);
    results.push({
      ...base,
      passed,
      actualOutput: answer,
      error: passed ? undefined : "Output did not match the expected output.",
    });
  }
  return results;
}

/** The first line of stderr, trimmed — enough to explain a crash without
 * leaking pages of interpreter output. */
function firstErrorLine(stderr: string): string {
  const line = stderr
    .split("\n")
    .map((item) => item.trim())
    .find((item) => item.length > 0);
  return truncate(line ?? "Your code stopped with an error.", 300);
}

/** Strips hidden-case detail: hidden cases show pass/fail only. */
export function toPublicCaseResult(result: InternalCaseResult): CaseResult {
  if (result.isHidden) {
    return {
      order: result.order,
      isHidden: true,
      passed: result.passed,
    };
  }
  return {
    order: result.order,
    isHidden: false,
    passed: result.passed,
    input: result.input,
    expectedOutput: result.expectedOutput,
    actualOutput: result.actualOutput,
    error: result.error,
  };
}

function attachVisibleData(
  results: InternalCaseResult[],
  cases: TestCaseRow[]
): InternalCaseResult[] {
  const byOrder = new Map(cases.map((testCase) => [testCase.order, testCase]));
  return results.map((result) => {
    const testCase = byOrder.get(result.order);
    if (!testCase || testCase.isHidden) {
      return result;
    }
    return {
      ...result,
      input: testCase.input,
      expectedOutput: testCase.expectedOutput,
    };
  });
}

/**
 * Trial run against the visible test cases only. No submission row is
 * created, so trying out an idea costs nothing on the student's record.
 */
export async function runVisibleTests(
  db: ProblemsDb,
  provider: ExecutionProvider,
  userId: string,
  problemSlug: string,
  code: string,
  language: ExecutionLanguage,
  limiter: TokenBucketRateLimiter = submissionRateLimiter
): Promise<RunResult> {
  checkLimit(limiter, `run:${userId}`, RUN_GLOBAL_LIMIT.limit, RUN_GLOBAL_LIMIT.windowMs);
  const problem = await loadProblemBySlug(db, problemSlug);
  const visible = (problem.testCases ?? [])
    .filter((testCase) => !testCase.isHidden)
    .sort((a, b) => a.order - b.order);
  const internal = attachVisibleData(
    await executeAgainstCases(provider, problem, visible, code, language),
    visible
  );
  const runtimeMs = internal.reduce((sum, item) => sum + item.runtimeMs, 0);
  return {
    problemSlug: problem.slug,
    passedCount: internal.filter((item) => item.passed).length,
    totalCount: internal.length,
    runtimeMs,
    results: internal.map(toPublicCaseResult),
  };
}

function outcomeOf(results: InternalCaseResult[]): SubmissionOutcome {
  if (results.some((item) => item.error === "Time limit exceeded.")) {
    return "TIMEOUT";
  }
  if (
    results.some(
      (item) =>
        item.error !== undefined &&
        item.error !== "Output did not match the expected output."
    )
  ) {
    return "ERROR";
  }
  return results.every((item) => item.passed) ? "PASSED" : "FAILED";
}

/**
 * Full submission: runs the code against every test case (visible and
 * hidden), records the submission, and audits the event. Rate limits
 * apply before any code runs. Hidden cases are masked in the response.
 */
export async function runProblemTests(
  db: ProblemsDb,
  provider: ExecutionProvider,
  userId: string,
  problemId: string,
  code: string,
  language: ExecutionLanguage,
  limiter: TokenBucketRateLimiter = submissionRateLimiter
): Promise<SubmitResult> {
  checkLimit(
    limiter,
    `submit:${userId}:${problemId}`,
    SUBMISSION_PER_PROBLEM_LIMIT.limit,
    SUBMISSION_PER_PROBLEM_LIMIT.windowMs
  );
  checkLimit(
    limiter,
    `submit:${userId}`,
    SUBMISSION_GLOBAL_LIMIT.limit,
    SUBMISSION_GLOBAL_LIMIT.windowMs
  );
  const problem = await loadProblemById(db, problemId);
  const cases = (problem.testCases ?? [])
    .slice()
    .sort((a, b) => a.order - b.order);
  const internal = attachVisibleData(
    await executeAgainstCases(provider, problem, cases, code, language),
    cases
  );
  const status = outcomeOf(internal);
  const runtimeMs = internal.reduce((sum, item) => sum + item.runtimeMs, 0);
  const passedCount = internal.filter((item) => item.passed).length;
  const failing = internal.find((item) => !item.passed);
  const shown = failing ?? internal[internal.length - 1];
  const submission = (await db.submission.create({
    data: {
      userId,
      problemId: problem.id,
      code,
      language,
      status: STORED_STATUS[status],
      output: shown
        ? truncate(shown.rawStdout || shown.rawStderr, 4096)
        : null,
      error: failing?.error ? truncate(failing.error, 1000) : null,
      runtimeMs,
    },
  })) as unknown as { id: string };
  // Audit metadata only: never the submitted code.
  await logAudit(db, {
    userId,
    type: "submission_create",
    outcome: "success",
    resourceId: submission.id,
    metadata: {
      problemId: problem.id,
      status,
      passedCount,
      totalCount: internal.length,
      runtimeMs,
    },
  });
  return {
    submissionId: submission.id,
    problemSlug: problem.slug,
    status,
    passedCount,
    totalCount: internal.length,
    runtimeMs,
    results: internal.map(toPublicCaseResult),
  };
}

/**
 * Lists submissions for a problem, newest first, paginated. By default
 * the caller's own submissions; an instructor or admin may pass another
 * user's id (the permitted-submissions read in the RBAC matrix).
 */
export async function listSubmissions(
  db: ProblemsDb,
  user: RoleHolder,
  problemSlug: string,
  options: { page?: number; pageSize?: number; userId?: string } = {}
): Promise<SubmissionList> {
  const ownerId = options.userId ?? user.id;
  if (ownerId !== user.id && !hasRole(user, "INSTRUCTOR", "ADMIN")) {
    throw new ForbiddenError("That belongs to another account.");
  }
  const problem = await loadProblemBySlug(db, problemSlug);
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 25));
  const rows = (await db.submission.findMany({
    where: { userId: ownerId, problemId: problem.id },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * pageSize,
    take: pageSize,
  })) as unknown as {
    id: string;
    status: string;
    language: string;
    runtimeMs: number | null;
    createdAt: Date;
    code: string;
  }[];
  const all = (await db.submission.findMany({
    where: { userId: ownerId, problemId: problem.id },
  })) as unknown as unknown[];
  const total = all.length;
  return {
    submissions: rows.map((row) => ({
      id: row.id,
      status: API_STATUS[row.status] ?? "ERROR",
      language: row.language,
      runtimeMs: row.runtimeMs,
      createdAt: row.createdAt.toISOString(),
      code: row.code,
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
