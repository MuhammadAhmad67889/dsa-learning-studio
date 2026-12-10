import { describe, expect, it } from "vitest";
import {
  buildGuestWorkerSource,
  guestOutputsMatch,
  summarizeGuestResults,
} from "../src/lib/guest-run";

describe("guest output comparison", () => {
  it("compares JSON values, ignoring spacing", () => {
    expect(guestOutputsMatch("[3,2,1]", "[3, 2, 1]")).toBe(true);
    expect(guestOutputsMatch("[1,2]", "[2,1]")).toBe(false);
  });

  it("falls back to trimmed text", () => {
    expect(guestOutputsMatch(" hello \n", "hello")).toBe(true);
    expect(guestOutputsMatch("hello", "bye")).toBe(false);
  });
});

describe("guest result summary", () => {
  const cases = [
    { input: "[1,2,3]", expectedOutput: "[3,2,1]", order: 1 },
    { input: "[4]", expectedOutput: "[4]", order: 2 },
  ];

  it("counts passes and keeps the sample detail", () => {
    const summary = summarizeGuestResults(cases, [
      { answer: "[3,2,1]" },
      { answer: "[9]" },
    ]);
    expect(summary.passedCount).toBe(1);
    expect(summary.totalCount).toBe(2);
    expect(summary.results[0].passed).toBe(true);
    expect(summary.results[1].actualOutput).toBe("[9]");
  });

  it("marks errors and missing outcomes as failed", () => {
    const summary = summarizeGuestResults(cases, [{ error: "boom" }]);
    expect(summary.passedCount).toBe(0);
    expect(summary.results[0].error).toBe("boom");
    expect(summary.results[1].error).toBeTruthy();
  });
});

describe("guest worker source", () => {
  it("includes the student code and the export check", () => {
    const source = buildGuestWorkerSource(
      "module.exports = (items) => items.reverse();"
    );
    expect(source).toContain("items.reverse()");
    expect(source).toContain("module.exports = yourFunction");
  });
});
