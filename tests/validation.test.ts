import { describe, expect, it } from "vitest";
import {
  MAX_JSON_BODY_BYTES,
  ValidationError,
  assertNoUnknownFields,
  checkBodySize,
  requireEmail,
  requireIntInRange,
  requireSixDigitCode,
  requireString,
} from "../src/lib/validate";

describe("field allow-list", () => {
  it("accepts a body with only allowed fields", () => {
    expect(() =>
      assertNoUnknownFields({ email: "a@b.co", password: "x" }, [
        "email",
        "password",
      ])
    ).not.toThrow();
  });

  it("rejects extra fields, including a smuggled role", () => {
    expect(() =>
      assertNoUnknownFields({ email: "a@b.co", role: "ADMIN" }, ["email"])
    ).toThrow(ValidationError);
    expect(() =>
      assertNoUnknownFields({ email: "a@b.co", role: "ADMIN" }, ["email"])
    ).toThrow(/Unexpected field\(s\): role/);
  });
});

describe("email validation", () => {
  it("accepts a normal address and lowercases it", () => {
    expect(requireEmail("Student@Example.COM")).toBe("student@example.com");
  });

  it("rejects addresses without @, without a domain dot, or with spaces", () => {
    for (const bad of [
      "not-an-email",
      "a@b",
      "a b@c.de",
      "@example.com",
      "a@.com",
    ]) {
      expect(() => requireEmail(bad)).toThrow(ValidationError);
    }
  });

  it("rejects an address over the length cap", () => {
    expect(() => requireEmail(`${"a".repeat(250)}@b.co`)).toThrow(
      ValidationError
    );
  });
});

describe("string and integer validation", () => {
  it("requireString enforces presence and length", () => {
    expect(requireString(" hello ", "name")).toBe("hello");
    expect(() => requireString("", "name")).toThrow(ValidationError);
    expect(() => requireString(42, "name")).toThrow(ValidationError);
    expect(() => requireString("abc", "name", { minLength: 5 })).toThrow(
      ValidationError
    );
    expect(() => requireString("abcdef", "name", { maxLength: 5 })).toThrow(
      ValidationError
    );
  });

  it("requireIntInRange enforces whole numbers inside the range", () => {
    expect(requireIntInRange(3, "count", 1, 5)).toBe(3);
    expect(() => requireIntInRange(0, "count", 1, 5)).toThrow(
      ValidationError
    );
    expect(() => requireIntInRange(6, "count", 1, 5)).toThrow(
      ValidationError
    );
    expect(() => requireIntInRange(2.5, "count", 1, 5)).toThrow(
      ValidationError
    );
    expect(() => requireIntInRange("3", "count", 1, 5)).toThrow(
      ValidationError
    );
  });

  it("requireSixDigitCode keeps leading zeros and rejects the rest", () => {
    expect(requireSixDigitCode("012345")).toBe("012345");
    expect(() => requireSixDigitCode("12345")).toThrow(ValidationError);
    expect(() => requireSixDigitCode("1234567")).toThrow(ValidationError);
    expect(() => requireSixDigitCode("12345a")).toThrow(ValidationError);
  });
});

describe("request size limit", () => {
  it("allows bodies up to 100 KB and rejects larger ones", () => {
    const under = "x".repeat(MAX_JSON_BODY_BYTES);
    const over = "x".repeat(MAX_JSON_BODY_BYTES + 1);
    expect(() => checkBodySize(under)).not.toThrow();
    expect(() => checkBodySize(over)).toThrow(
      "Request body is too large."
    );
  });
});
