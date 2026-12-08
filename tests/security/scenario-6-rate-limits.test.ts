// Scenario 6 — rate limits hold.
// Covers the sixth required verification scenario, at the limiter and
// service layers (the same limits the login route, the proxy and the
// submit services enforce): login, problem submit, quiz submit, and
// the generic API limit. Each check uses a fresh limiter so tests
// cannot starve each other.

import { describe, expect, it } from "vitest";
import type { ExecutionResult } from "../../src/lib/execution";
import { runProblemTests, SUBMISSION_PER_PROBLEM_LIMIT } from "../../src/lib/problems";
import {
  checkRateLimit,
  GENERIC_API_RATE_LIMIT,
  LOGIN_RATE_LIMIT,
  QUIZ_SUBMIT_RATE_LIMIT,
  TokenBucketRateLimiter,
} from "../../src/lib/rate-limit";
import { submitQuiz } from "../../src/lib/quizzes";
import { LESSON_ID, PROBLEM_SLUG, twoStudents, wrongAnswers } from "./helpers";

describe("Scenario 6 — rate limits hold", () => {
  it("login blocks after 5 attempts in 15 minutes (6th gets 429)", () => {
    const limiter = new TokenBucketRateLimiter();
    for (let attempt = 1; attempt <= LOGIN_RATE_LIMIT.limit; attempt += 1) {
      const result = limiter.check(
        "login:203.0.113.7",
        LOGIN_RATE_LIMIT.limit,
        LOGIN_RATE_LIMIT.windowMs
      );
      expect(result.allowed).toBe(true);
    }
    const blocked = limiter.check(
      "login:203.0.113.7",
      LOGIN_RATE_LIMIT.limit,
      LOGIN_RATE_LIMIT.windowMs
    );
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    // A different address is unaffected: limits are per key.
    const other = limiter.check(
      "login:198.51.100.9",
      LOGIN_RATE_LIMIT.limit,
      LOGIN_RATE_LIMIT.windowMs
    );
    expect(other.allowed).toBe(true);
  });

  it("problem submit blocks after 10 per problem in 10 minutes (11th gets 429)", async () => {
    const { db, idA } = await twoStudents();
    const problem = db.problems.find((row) => row.slug === PROBLEM_SLUG)!;
    // A canned provider so the test measures the limit, not the runner.
    const provider = {
      name: "mock",
      run: async (): Promise<ExecutionResult> => ({
        stdout: "__DSA_RESULT__ [1, 2]\n",
        stderr: "",
        exitCode: 0,
        timedOut: false,
        killed: false,
        runtimeMs: 1,
      }),
    };
    const limiter = new TokenBucketRateLimiter();
    for (let n = 1; n <= SUBMISSION_PER_PROBLEM_LIMIT.limit; n += 1) {
      await runProblemTests(
        db.asProblemsDb(),
        provider,
        idA,
        problem.id,
        "function reverseArray(arr) { return arr; }",
        "javascript",
        limiter
      );
    }
    await expect(
      runProblemTests(
        db.asProblemsDb(),
        provider,
        idA,
        problem.id,
        "function reverseArray(arr) { return arr; }",
        "javascript",
        limiter
      )
    ).rejects.toMatchObject({ status: 429 });
    expect(db.submissions).toHaveLength(SUBMISSION_PER_PROBLEM_LIMIT.limit);
  });

  it("quiz submit blocks after 5 attempts per hour (6th gets 429)", async () => {
    const { db, idA } = await twoStudents();
    const quiz = db.quizzes.find((row) => row.lessonId === LESSON_ID)!;
    const limiter = new TokenBucketRateLimiter();
    const answers = await wrongAnswers(db);
    for (let n = 1; n <= QUIZ_SUBMIT_RATE_LIMIT.limit; n += 1) {
      const result = await submitQuiz(db.asQuizzesDb(), idA, quiz.id, answers, { limiter });
      expect(result.score).toBe(0);
    }
    await expect(
      submitQuiz(db.asQuizzesDb(), idA, quiz.id, answers, { limiter })
    ).rejects.toMatchObject({ status: 429 });
    expect(db.quizAttempts).toHaveLength(QUIZ_SUBMIT_RATE_LIMIT.limit);
  });

  it("the generic API limit triggers 429 under a burst (proxy pattern)", () => {
    for (let n = 1; n <= GENERIC_API_RATE_LIMIT.limit; n += 1) {
      const result = checkRateLimit(
        "api:203.0.113.7",
        GENERIC_API_RATE_LIMIT.limit,
        GENERIC_API_RATE_LIMIT.windowMs
      );
      expect(result.allowed).toBe(true);
    }
    const blocked = checkRateLimit(
      "api:203.0.113.7",
      GENERIC_API_RATE_LIMIT.limit,
      GENERIC_API_RATE_LIMIT.windowMs
    );
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});
