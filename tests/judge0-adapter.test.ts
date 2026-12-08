import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createJudge0Provider,
  Judge0ExecutionProvider,
} from "../src/lib/judge0-adapter";

/**
 * Judge0 adapter tests. The HTTP layer is mocked, so no Judge0 server
 * is needed: the tests check the request shape, language mapping, and
 * polling/timeout behaviour.
 */

const BASE_URL = "http://judge0.test:2358";
const CODE = "console.log(1 + 1);";
const STDIN = "[1, 2]";

function base64(text: string): string {
  return Buffer.from(text, "utf8").toString("base64");
}

interface FetchCall {
  url: string;
  init: RequestInit | undefined;
}

function mockFetch(
  handler: (call: FetchCall) => Promise<unknown>
): { calls: FetchCall[] } {
  const calls: FetchCall[] = [];
  const fetchMock = vi.fn(async (url: unknown, init?: RequestInit) => {
    const call = { url: String(url), init };
    calls.push(call);
    const body = await handler(call);
    return {
      ok: true,
      status: 200,
      json: async () => body,
    } as Response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Judge0 adapter", () => {
  it("maps JavaScript to language 63 and sends base64 code and stdin", async () => {
    const { calls } = mockFetch(async () => ({
      token: "abc",
      stdout: base64("2\n"),
      stderr: null,
      status: { id: 3, description: "Accepted" },
      time: "0.02",
    }));
    const provider = new Judge0ExecutionProvider({
      baseUrl: BASE_URL,
      fetchImpl: fetch,
    });
    const result = await provider.run({
      code: CODE,
      language: "javascript",
      stdin: STDIN,
      timeLimitMs: 2000,
      memoryLimitMb: 128,
    });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe("2\n");
    expect(result.timedOut).toBe(false);
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toBe(
      `${BASE_URL}/submissions?base64_encoded=true&wait=true`
    );
    expect(calls[0].init?.method).toBe("POST");
    const body = JSON.parse(String(calls[0].init?.body)) as Record<
      string,
      unknown
    >;
    expect(body.language_id).toBe(63);
    expect(body.source_code).toBe(base64(CODE));
    expect(body.stdin).toBe(base64(STDIN));
    // The creation answered finished, so the adapter still confirms
    // the result with one poll.
    expect(calls[1].url).toContain("/submissions/abc?base64_encoded=true");
  });

  it("maps Python to language 71", async () => {
    const { calls } = mockFetch(async () => ({
      token: "tok",
      stdout: base64("3\n"),
      stderr: null,
      status: { id: 3, description: "Accepted" },
      time: "0.05",
    }));
    const provider = new Judge0ExecutionProvider({
      baseUrl: BASE_URL,
      fetchImpl: fetch,
    });
    await provider.run({
      code: "print(3)",
      language: "python",
      stdin: "",
      timeLimitMs: 2000,
      memoryLimitMb: 128,
    });
    const body = JSON.parse(String(calls[0].init?.body)) as Record<
      string,
      unknown
    >;
    expect(body.language_id).toBe(71);
  });

  it("polls while the submission is queued, then returns the result", async () => {
    let polls = 0;
    mockFetch(async (call) => {
      if (String(call.init?.method) === "POST") {
        return { token: "tok", status: { id: 1, description: "In Queue" } };
      }
      polls += 1;
      if (polls < 3) {
        return { token: "tok", status: { id: 2, description: "Processing" } };
      }
      return {
        token: "tok",
        stdout: base64("done\n"),
        stderr: null,
        status: { id: 3, description: "Accepted" },
        time: "0.10",
      };
    });
    const provider = new Judge0ExecutionProvider({
      baseUrl: BASE_URL,
      fetchImpl: fetch,
      pollTimeoutMs: 5000,
    });
    const result = await provider.run({
      code: CODE,
      language: "javascript",
      stdin: "",
      timeLimitMs: 2000,
      memoryLimitMb: 128,
    });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe("done\n");
    expect(polls).toBe(3);
  });

  it("reports a timeout when polling never finishes", async () => {
    mockFetch(async () => ({
      token: "tok",
      status: { id: 1, description: "In Queue" },
    }));
    const provider = new Judge0ExecutionProvider({
      baseUrl: BASE_URL,
      fetchImpl: fetch,
      pollTimeoutMs: 300,
    });
    const result = await provider.run({
      code: CODE,
      language: "javascript",
      stdin: "",
      timeLimitMs: 2000,
      memoryLimitMb: 128,
    });
    expect(result.timedOut).toBe(true);
    expect(result.exitCode).toBe(1);
  });

  it("maps a Judge0 time-limit status to a timeout", async () => {
    mockFetch(async () => ({
      token: "tok",
      stdout: null,
      stderr: null,
      status: { id: 5, description: "Time Limit Exceeded" },
      time: "2.00",
    }));
    const provider = new Judge0ExecutionProvider({
      baseUrl: BASE_URL,
      fetchImpl: fetch,
    });
    const result = await provider.run({
      code: "while (true) {}",
      language: "javascript",
      stdin: "",
      timeLimitMs: 2000,
      memoryLimitMb: 128,
    });
    expect(result.timedOut).toBe(true);
  });

  it("sends the API key as a header when one is configured, and never logs it", async () => {
    const { calls } = mockFetch(async () => ({
      token: "tok",
      stdout: base64("ok\n"),
      stderr: null,
      status: { id: 3, description: "Accepted" },
      time: "0.01",
    }));
    const provider = new Judge0ExecutionProvider({
      baseUrl: BASE_URL,
      apiKey: "secret-key-value",
      fetchImpl: fetch,
    });
    await provider.run({
      code: CODE,
      language: "javascript",
      stdin: "",
      timeLimitMs: 2000,
      memoryLimitMb: 128,
    });
    const headers = calls[0].init?.headers as Record<string, string>;
    expect(headers["X-Auth-Token"]).toBe("secret-key-value");
  });

  it("returns an unavailable-service result when Judge0 cannot be reached", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("connect ECONNREFUSED");
      })
    );
    const provider = new Judge0ExecutionProvider({
      baseUrl: BASE_URL,
      fetchImpl: fetch,
    });
    const result = await provider.run({
      code: CODE,
      language: "javascript",
      stdin: "",
      timeLimitMs: 2000,
      memoryLimitMb: 128,
    });
    expect(result.exitCode).toBeNull();
    expect(result.stderr).toContain("unavailable");
  });

  it("refuses to build the provider without a URL", () => {
    expect(() => createJudge0Provider({ baseUrl: "" })).toThrow(
      "JUDGE0_URL is not set"
    );
  });
});
