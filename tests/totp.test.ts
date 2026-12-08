import { describe, expect, it } from "vitest";
import {
  base32Decode,
  base32Encode,
  buildOtpAuthUrl,
  generateRecoveryCodes,
  generateSecret,
  hashRecoveryCode,
  recoveryCodeMatches,
  totpCode,
  verifyTotp,
} from "../src/lib/totp";

describe("base32 codec", () => {
  it("round-trips arbitrary bytes", () => {
    const bytes = Buffer.from("hello world, totp test 123");
    expect(base32Decode(base32Encode(bytes))?.toString()).toBe(
      bytes.toString()
    );
  });

  it("rejects characters outside the alphabet", () => {
    expect(base32Decode("not-base32-01!")).toBeNull();
  });
});

describe("TOTP codes", () => {
  it("verifies the code for the current step", () => {
    const secret = generateSecret();
    const now = Date.now();
    const code = totpCode(secret, now);
    expect(code).toMatch(/^[0-9]{6}$/);
    expect(verifyTotp(secret, code!, now)).toBe(true);
  });

  it("rejects a wrong code", () => {
    const secret = generateSecret();
    expect(verifyTotp(secret, "000000")).toBe(false);
    expect(verifyTotp(secret, "12345")).toBe(false);
    expect(verifyTotp(secret, "abcdef")).toBe(false);
  });

  it("rejects a code generated from a different secret", () => {
    const secret = generateSecret();
    const otherSecret = generateSecret();
    const now = Date.now();
    const code = totpCode(otherSecret, now);
    expect(verifyTotp(secret, code!, now)).toBe(false);
  });

  it("accepts a code from one step either side, but not two steps away", () => {
    const secret = generateSecret();
    const now = Date.now();
    const previousStep = totpCode(secret, now - 30_000);
    const nextStep = totpCode(secret, now + 30_000);
    const twoStepsAway = totpCode(secret, now + 60_000);
    expect(verifyTotp(secret, previousStep!, now)).toBe(true);
    expect(verifyTotp(secret, nextStep!, now)).toBe(true);
    expect(verifyTotp(secret, twoStepsAway!, now)).toBe(false);
  });

  it("builds an otpauth URL with the secret and issuer", () => {
    const secret = generateSecret();
    const url = buildOtpAuthUrl(secret, "student@example.com");
    expect(url.startsWith("otpauth://totp/")).toBe(true);
    expect(url).toContain(`secret=${secret}`);
    expect(url).toContain("issuer=DSA%20Learning%20Studio");
    expect(url).toContain("student%40example.com");
  });
});

describe("recovery codes", () => {
  it("generates 10 unique 8-character codes", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(10);
    for (const code of codes) {
      expect(code).toMatch(/^[A-Z2-9]{8}$/);
    }
    expect(new Set(codes).size).toBe(10);
  });

  it("matches a code against its hash, and nothing else", () => {
    const codes = generateRecoveryCodes();
    const hash = hashRecoveryCode(codes[0]);
    expect(recoveryCodeMatches(codes[0], hash)).toBe(true);
    expect(recoveryCodeMatches(codes[1], hash)).toBe(false);
    expect(recoveryCodeMatches("WRONGCOD", hash)).toBe(false);
  });
});
