import { describe, expect, it } from "vitest";
import {
  getProblemBySlug,
  RateLimitError,
  runProblemTests,
  runVisibleTests,
  validateSubmissionInput,
} from "../src/lib/problems";
import { TokenBucketRateLimiter } from "../src/lib/rate-limit";
import { localExecutionProvider } from "../src/lib/local-runner";
import type { ExecutionProvider, ExecutionResult } from "../src/lib/execution";
import { FakeDb, seedFakeCurriculum } from "./fake-db";

/**
 * Problem service tests against the fake DB. The happy-path tests use
 * the real local runner (fast: five short node runs); the limit and
 * failure tests use a mock provider so they stay instant.
 */

const PROBLEM_SLUG = "reverse-an-array";
const PROBLEM_ID = "problem-reverse-an-array";

const CORRECT_JS = `function reverseArray(arr) {
  const out = [];
  for (let i = arr.length - 1; i >= 0; i--) out.push(arr[i]);
  return out;
}

module.exports = reverseArray;
`;

const CORRECT_PYTHON = `def solve(arr):
    out = []
    for i in range(len(arr) - 1, -1, -1):
        out.append(arr[i])
    return out
`;

const WRONG_JS = `function reverseArray(arr) {
  return arr;
}

module.exports = reverseArray;
`;

function seededDb(): FakeDb {
  const db = new FakeDb();
  seedFakeCurriculum(db);
  return db;
}

/** A provider that always answers the same canned result. */
function cannedProvider(result: ExecutionResult): ExecutionProvider {
  return { name: "mock", run: async () => result };
}

const OK_RESULT: ExecutionResult = {
  stdout: "",
  stderr: "",
  exitCode: 0,
  timedOut: false,
  killed: false,
  runtimeMs: 5,
};

describe("getProblemBySlug", () => {
  it("returns the problem with visible test cases only", async () => {
    const db = seededDb();
    const problem = await getProblemBySlug(db.asProblemsDb(), PROBLEM_SLUG);
    expect(problem.title).toBe("Reverse an Array");
    expect(problem.lesson.title).toBe("Arrays: The Basics");
    expect(problem.module.slug).toBe("arrays-and-strings");
    expect(problem.visibleTestCases).toHaveLength(3);
    const serialized = JSON.stringify(problem);
    expect(serialized).not.toContain("[42, 0, -3, 10]");
    expect(serialized).not.toContain("[3, 2, 2, 1, 1]");
  });
});

describe("runVisibleTests (trial run)", () => {
  it("passes all visible cases for correct JavaScript, without a submission row", async () => {
    const db = seededDb();
    const result = await runVisibleTests(
      db.asProblemsDb(),
      localExecutionProvider,
      "user-1",
      PROBLEM_SLUG,
      CORRECT_JS,
      "javascript"
    );
    expect(result.passedCount).toBe(3);
    expect(result.totalCount).toBe(3);
    expect(result.results.every((item) => item.passed)).toBe(true);
    expect(db.submissions).toHaveLength(0);
  });

  it("passes all cases for a correct Python solution", async () => {
    const db = seededDb();
    const result = await runVisibleTests(
      db.asProblemsDb(),
      localExecutionProvider,
      "user-1",
      PROBLEM_SLUG,
      CORRECT_PYTHON,
      "python"
    );
    expect(result.passedCount).toBe(3);
    expect(result.totalCount).toBe(3);
  });
});

describe("runProblemTests (submit)", () => {
  it("passes all cases for correct code and records an ACCEPTED submission", async () => {
    const db = seededDb();
    const result = await runProblemTests(
      db.asProblemsDb(),
      localExecutionProvider,
      "user-1",
      PROBLEM_ID,
      CORRECT_JS,
      "javascript"
    );
    expect(result.status).toBe("PASSED");
    expect(result.passedCount).toBe(5);
    expect(result.totalCount).toBe(5);
    expect(db.submissions).toHaveLength(1);
    expect(db.submissions[0].status).toBe("ACCEPTED");
    expect(db.submissions[0].language).toBe("javascript");
    expect(db.submissions[0].userId).toBe("user-1");
    // The audit log records metadata only — never the submitted code.
    expect(db.auditEvents).toHaveLength(1);
    expect(db.auditEvents[0].type).toBe("submission_create");
    expect(JSON.stringify(db.auditEvents[0].metadata)).not.toContain(
      "reverseArray"
    );
  });

  it("fails wrong code and records a WRONG_ANSWER submission", async () => {
    const db = seededDb();
    const result = await runProblemTests(
      db.asProblemsDb(),
      localExecutionProvider,
      "user-1",
      PROBLEM_ID,
      WRONG_JS,
      "javascript"
    );
    expect(result.status).toBe("FAILED");
    expect(result.passedCount).toBe(2);
    expect(db.submissions[0].status).toBe("WRONG_ANSWER");
  });

  it("never reveals hidden inputs or expected outputs in the response", async () => {
    const db = seededDb();
    const result = await runProblemTests(
      db.asProblemsDb(),
      localExecutionProvider,
      "user-1",
      PROBLEM_ID,
      CORRECT_JS,
      "javascript"
    );
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("[42, 0, -3, 10]");
    expect(serialized).not.toContain("[3, 2, 2, 1, 1]");
    expect(serialized).not.toContain("[10, -3, 0, 42]");
    expect(serialized).not.toContain("[1, 1, 2, 2, 3]");
    const hidden = result.results.filter((item) => item.isHidden);
    expect(hidden).toHaveLength(2);
    for (const item of hidden) {
      expect(item.input).toBeUndefined();
      expect(item.expectedOutput).toBeUndefined();
      expect(item.actualOutput).toBeUndefined();
      expect(item.passed).toBe(true);
    }
  });

  it("records TIMEOUT when the run times out", async () => {
    const db = seededDb();
    const provider = cannedProvider({ ...OK_RESULT, timedOut: true });
    const result = await runProblemTests(
      db.asProblemsDb(),
      provider,
      "user-1",
      PROBLEM_ID,
      CORRECT_JS,
      "javascript"
    );
    expect(result.status).toBe("TIMEOUT");
    expect(db.submissions[0].status).toBe("TIME_LIMIT_EXCEEDED");
  });

  it("records ERROR when the code crashes", async () => {
    const db = seededDb();
    const provider = cannedProvider({
      ...OK_RESULT,
      exitCode: 1,
      stderr: "ReferenceError: foo is not defined\n",
    });
    const result = await runProblemTests(
      db.asProblemsDb(),
      provider,
      "user-1",
      PROBLEM_ID,
      "module.exports = () => foo;",
      "javascript"
    );
    expect(result.status).toBe("ERROR");
    expect(db.submissions[0].status).toBe("RUNTIME_ERROR");
  });

  it("blocks the 11th submission to the same problem within 10 minutes", async () => {
    const db = seededDb();
    const limiter = new TokenBucketRateLimiter();
    const provider = cannedProvider(OK_RESULT);
    for (let i = 0; i < 10; i += 1) {
      await runProblemTests(
        db.asProblemsDb(),
        provider,
        "user-1",
        PROBLEM_ID,
        CORRECT_JS,
        "javascript",
        limiter
      );
    }
    await expect(
      runProblemTests(
        db.asProblemsDb(),
        provider,
        "user-1",
        PROBLEM_ID,
        CORRECT_JS,
        "javascript",
        limiter
      )
    ).rejects.toMatchObject({ status: 429 });
    await expect(
      runProblemTests(
        db.asProblemsDb(),
        provider,
        "user-1",
        PROBLEM_ID,
        CORRECT_JS,
        "javascript",
        limiter
      )
    ).rejects.toBeInstanceOf(RateLimitError);
    // The blocked attempt created no submission row.
    expect(db.submissions).toHaveLength(10);
  });

  it("still allows a different user after one user hits the limit", async () => {
    const db = seededDb();
    const limiter = new TokenBucketRateLimiter();
    const provider = cannedProvider(OK_RESULT);
    for (let i = 0; i < 10; i += 1) {
      await runProblemTests(
        db.asProblemsDb(),
        provider,
        "user-1",
        PROBLEM_ID,
        CORRECT_JS,
        "javascript",
        limiter
      );
    }
    const result = await runProblemTests(
      db.asProblemsDb(),
      provider,
      "user-2",
      PROBLEM_ID,
      CORRECT_JS,
      "javascript",
      limiter
    );
    expect(result.submissionId).toBeTruthy();
  });
});

describe("validateSubmissionInput", () => {
  it("rejects code over 32 KB and unknown languages", () => {
    expect(() =>
      validateSubmissionInput("x".repeat(33 * 1024), "javascript")
    ).toThrow();
    expect(() => validateSubmissionInput("code", "ruby")).toThrow();
    expect(() => validateSubmissionInput("", "javascript")).toThrow();
  });
});
