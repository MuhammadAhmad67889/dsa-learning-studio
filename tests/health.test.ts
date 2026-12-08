import { describe, expect, it } from "vitest";
import { checkDatabase } from "../src/lib/health";

// The health probe is the only place that decides "up" vs "down".
// It must answer "down" — never hang, never throw — when the database
// is missing, refuses the connection, or takes too long.

describe("checkDatabase", () => {
  it("reports up when the probe resolves", async () => {
    await expect(checkDatabase(async () => undefined)).resolves.toBe("up");
  });

  it("reports down when the probe rejects", async () => {
    await expect(
      checkDatabase(async () => {
        throw new Error("connection refused");
      })
    ).resolves.toBe("down");
  });

  it("reports down when the probe never resolves", async () => {
    await expect(
      checkDatabase(() => new Promise(() => undefined), 50)
    ).resolves.toBe("down");
  });
});
