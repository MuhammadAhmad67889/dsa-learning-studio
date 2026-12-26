import { describe, expect, it } from "vitest";
import { AuthError, createSession } from "../src/lib/session";
import {
  getProblemApi,
  listSubmissionsApi,
  runProblemApi,
  submitProblemApi,
} from "../src/lib/problem-api";
import { localExecutionProvider } from "../src/lib/local-runner";
import type { ExecutionProvider, ExecutionResult } from "../src/lib/execution";
import {
  cookieHeaderFor,
  FakeDb,
  seedFakeCurriculum,
  TEST_META,
} from "./fake-db";

/**
 * Problem API tests against the fake DB: auth, role checks, hidden-case
 * masking in responses, and own-only submission lists.
 */

const SLUG = "reverse-an-array";

const CORRECT_JS = `function reverseArray(arr) {
  const out = [];
  for (let i = arr.length - 1; i >= 0; i--) out.push(arr[i]);
  return out;
}

module.exports = reverseArray;
`;

async function signedInDb(
  role = "STUDENT",
  email = "student@example.com"
): Promise<{ db: FakeDb; cookie: string; userId: string }> {
  const db = new FakeDb();
  seedFakeCurriculum(db);
  const user = await db.user.create({
    data: {
      email,
      passwordHash: "hash",
      role,
      emailVerified: true,
    },
  });
  const { token } = await createSession(
    db.asProblemApiDb(),
    user.id,
    TEST_META
  );
  return { db, cookie: cookieHeaderFor(token), userId: user.id };
}

/** A provider that always answers the same canned result. */
function cannedProvider(result: ExecutionResult): ExecutionProvider {
  return { name: "mock", run: async () => result };
}

describe("problem API", () => {
  it("lets a guest read a problem, with hidden cases removed", async () => {
    const db = new FakeDb();
    seedFakeCurriculum(db);
    const result = await getProblemApi(db.asProblemApiDb(), null, SLUG);
    expect(result.status).toBe(200);
    const problem = result.body.problem as Record<string, unknown>;
    expect(problem.title).toBe("Reverse an Array");
    expect(problem.visibleTestCases).toHaveLength(3);
    expect(JSON.stringify(result.body)).not.toContain("[42, 0, -3, 10]");
  });

  it("refuses a guest running code (401)", async () => {
    const db = new FakeDb();
    seedFakeCurriculum(db);
    await expect(
      runProblemApi(db.asProblemApiDb(), null, SLUG, {
        code: CORRECT_JS,
        language: "javascript",
      })
    ).rejects.toBeInstanceOf(AuthError);
    await expect(
      runProblemApi(db.asProblemApiDb(), null, SLUG, {
        code: CORRECT_JS,
        language: "javascript",
      })
    ).rejects.toMatchObject({ status: 401 });
  });

  it("refuses a guest submitting code (401)", async () => {
    const db = new FakeDb();
    seedFakeCurriculum(db);
    await expect(
      submitProblemApi(db.asProblemApiDb(), null, SLUG, {
        code: CORRECT_JS,
        language: "javascript",
      })
    ).rejects.toMatchObject({ status: 401 });
  });

  it("lets an admin run code against the visible cases", async () => {
    const { db, cookie } = await signedInDb("ADMIN", "admin@example.com");
    const result = await runProblemApi(
      db.asProblemApiDb(),
      cookie,
      SLUG,
      { code: CORRECT_JS, language: "javascript" },
      { provider: localExecutionProvider }
    );
    expect(result.status).toBe(200);
    const run = result.body.run as {
      passedCount: number;
      totalCount: number;
    };
    expect(run.passedCount).toBe(3);
    expect(run.totalCount).toBe(3);
    expect(db.submissions).toHaveLength(0);
  });

  it("masks hidden cases in the submit response", async () => {
    const { db, cookie } = await signedInDb("ADMIN", "admin@example.com");
    const result = await submitProblemApi(
      db.asProblemApiDb(),
      cookie,
      SLUG,
      { code: CORRECT_JS, language: "javascript" },
      { provider: localExecutionProvider }
    );
    expect(result.status).toBe(200);
    const submission = result.body.submission as {
      status: string;
      results: { isHidden: boolean; input?: string; expectedOutput?: string }[];
    };
    expect(submission.status).toBe("PASSED");
    expect(submission.results).toHaveLength(5);
    const hidden = submission.results.filter((item) => item.isHidden);
    expect(hidden).toHaveLength(2);
    for (const item of hidden) {
      expect(item.input).toBeUndefined();
      expect(item.expectedOutput).toBeUndefined();
    }
    expect(JSON.stringify(result.body)).not.toContain("[42, 0, -3, 10]");
    expect(JSON.stringify(result.body)).not.toContain("[10, -3, 0, 42]");
  });

  it("rejects code over the size cap (400)", async () => {
    const { db, cookie } = await signedInDb("ADMIN", "admin@example.com");
    await expect(
      submitProblemApi(db.asProblemApiDb(), cookie, SLUG, {
        code: "x".repeat(33 * 1024),
        language: "javascript",
      })
    ).rejects.toMatchObject({ name: "ValidationError" });
  });

  it("lists only the caller's own submissions", async () => {
    const { db, cookie } = await signedInDb("ADMIN", "admin@example.com");
    const otherUser = await db.user.create({
      data: {
        email: "second@example.com",
        passwordHash: "hash",
        role: "ADMIN",
        emailVerified: true,
      },
    });
    const { token } = await createSession(
      db.asProblemApiDb(),
      otherUser.id,
      TEST_META
    );
    const provider = cannedProvider({
      stdout: "",
      stderr: "",
      exitCode: 0,
      timedOut: false,
      killed: false,
      runtimeMs: 5,
    });
    await submitProblemApi(
      db.asProblemApiDb(),
      cookie,
      SLUG,
      { code: CORRECT_JS, language: "javascript" },
      { provider }
    );
    await submitProblemApi(
      db.asProblemApiDb(),
      cookieHeaderFor(token),
      SLUG,
      { code: CORRECT_JS, language: "javascript" },
      { provider }
    );
    expect(db.submissions).toHaveLength(2);

    const own = await listSubmissionsApi(db.asProblemApiDb(), cookie, SLUG, {});
    expect(own.status).toBe(200);
    const submissions = own.body.submissions as { id: string }[];
    expect(submissions).toHaveLength(1);
  });

  it("lets an instructor read another user's submissions, but not a student", async () => {
    const student = await signedInDb("ADMIN", "admin@example.com");
    const db = student.db;
    const instructorUser = await db.user.create({
      data: {
        email: "teacher@example.com",
        passwordHash: "hash",
        role: "INSTRUCTOR",
        emailVerified: true,
      },
    });
    const { token } = await createSession(
      db.asProblemApiDb(),
      instructorUser.id,
      TEST_META
    );
    const instructorCookie = cookieHeaderFor(token);

    const provider = cannedProvider({
      stdout: "",
      stderr: "",
      exitCode: 0,
      timedOut: false,
      killed: false,
      runtimeMs: 5,
    });
    await submitProblemApi(
      db.asProblemApiDb(),
      student.cookie,
      SLUG,
      { code: CORRECT_JS, language: "javascript" },
      { provider }
    );

    const asInstructor = await listSubmissionsApi(
      db.asProblemApiDb(),
      instructorCookie,
      SLUG,
      { userId: student.userId }
    );
    expect(asInstructor.status).toBe(200);
    expect(
      (asInstructor.body.submissions as unknown[]).length
    ).toBe(1);

    const otherStudent = await db.user.create({
      data: {
        email: "other@example.com",
        passwordHash: "hash",
        role: "STUDENT",
        emailVerified: true,
      },
    });
    const { token: otherToken } = await createSession(
      db.asProblemApiDb(),
      otherStudent.id,
      TEST_META
    );
    await expect(
      listSubmissionsApi(db.asProblemApiDb(), cookieHeaderFor(otherToken), SLUG, {
        userId: student.userId,
      })
    ).rejects.toMatchObject({ status: 403 });
  });

  it("refuses a fresh student account running or submitting on the server (403)", async () => {
    // Public registration creates STUDENT accounts, so this is the
    // stranger case: no server execution, and the provider is never
    // handed the code.
    const { db, cookie } = await signedInDb("STUDENT", "new@example.com");
    let providerCalls = 0;
    const provider: ExecutionProvider = {
      name: "counting-mock",
      run: async () => {
        providerCalls += 1;
        return {
          stdout: "",
          stderr: "",
          exitCode: 0,
          timedOut: false,
          killed: false,
          runtimeMs: 1,
        };
      },
    };
    await expect(
      runProblemApi(
        db.asProblemApiDb(),
        cookie,
        SLUG,
        { code: CORRECT_JS, language: "javascript" },
        { provider }
      )
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      submitProblemApi(
        db.asProblemApiDb(),
        cookie,
        SLUG,
        { code: CORRECT_JS, language: "javascript" },
        { provider }
      )
    ).rejects.toMatchObject({ status: 403 });
    expect(providerCalls).toBe(0);
    expect(db.submissions).toHaveLength(0);
  });

  it("refuses an instructor running code on the server (403)", async () => {
    const { db, cookie } = await signedInDb(
      "INSTRUCTOR",
      "teacher@example.com"
    );
    await expect(
      runProblemApi(db.asProblemApiDb(), cookie, SLUG, {
        code: CORRECT_JS,
        language: "javascript",
      })
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      submitProblemApi(db.asProblemApiDb(), cookie, SLUG, {
        code: CORRECT_JS,
        language: "javascript",
      })
    ).rejects.toMatchObject({ status: 403 });
    expect(db.submissions).toHaveLength(0);
  });

  it("still lets a student read their own (empty) submission list", async () => {
    const { db, cookie } = await signedInDb("STUDENT", "new@example.com");
    const own = await listSubmissionsApi(db.asProblemApiDb(), cookie, SLUG, {});
    expect(own.status).toBe(200);
    expect(own.body.submissions).toHaveLength(0);
  });

  it("refuses a guest listing submissions (401)", async () => {
    const db = new FakeDb();
    seedFakeCurriculum(db);
    await expect(
      listSubmissionsApi(db.asProblemApiDb(), null, SLUG, {})
    ).rejects.toMatchObject({ status: 401 });
  });
});
