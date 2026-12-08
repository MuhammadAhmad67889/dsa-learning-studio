import { describe, expect, it } from "vitest";
import {
  hashPassword,
  passwordProblems,
  verifyPassword,
} from "../src/lib/password";

describe("password hashing", () => {
  it("hashes and verifies a password (round-trip)", async () => {
    const stored = await hashPassword("correct-horse-1");
    expect(stored.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("correct-horse-1", stored)).toBe(true);
  });

  it("rejects the wrong password", async () => {
    const stored = await hashPassword("correct-horse-1");
    expect(await verifyPassword("correct-horse-2", stored)).toBe(false);
    expect(await verifyPassword("", stored)).toBe(false);
  });

  it("uses a different salt every time, so equal passwords hash differently", async () => {
    const first = await hashPassword("same-password-1");
    const second = await hashPassword("same-password-1");
    expect(first).not.toBe(second);
    expect(await verifyPassword("same-password-1", first)).toBe(true);
    expect(await verifyPassword("same-password-1", second)).toBe(true);
  });

  it("returns false for a malformed stored hash instead of throwing", async () => {
    expect(await verifyPassword("whatever-1", "not-a-hash")).toBe(false);
    expect(await verifyPassword("whatever-1", "")).toBe(false);
    expect(await verifyPassword("whatever-1", "scrypt$onlyonepart")).toBe(
      false
    );
  });
});

describe("password strength rules", () => {
  it("accepts a password with 8+ characters, a letter, and a digit", () => {
    expect(passwordProblems("correct-1")).toEqual([]);
    expect(passwordProblems("a1b2c3d4e5")).toEqual([]);
  });

  it("lists every problem with a weak password", () => {
    expect(passwordProblems("short")).toContain(
      "Password must be at least 8 characters long."
    );
    expect(passwordProblems("short")).toContain(
      "Password must contain at least one digit."
    );
    expect(passwordProblems("12345678")).toContain(
      "Password must contain at least one letter."
    );
    expect(passwordProblems("abcdefgh")).toContain(
      "Password must contain at least one digit."
    );
    // Too short, no letter, no digit: all three problems at once.
    expect(passwordProblems("!!!")).toHaveLength(3);
  });
});
