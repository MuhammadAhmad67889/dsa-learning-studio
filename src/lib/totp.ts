import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

/**
 * TOTP (RFC 6238) hand-rolled with node:crypto only: own base32 codec,
 * HMAC-SHA1, 30-second steps, 6-digit codes. No dependency.
 */

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;
const TOTP_WINDOW_STEPS = 1;
const ISSUER = "DSA Learning Studio";

/** Encodes raw bytes as base32 (RFC 4648, no padding). */
export function base32Encode(bytes: Buffer): string {
  let output = "";
  let buffer = 0;
  let bitsLeft = 0;
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bitsLeft += 8;
    while (bitsLeft >= 5) {
      bitsLeft -= 5;
      output += BASE32_ALPHABET[(buffer >> bitsLeft) & 31];
    }
  }
  if (bitsLeft > 0) {
    output += BASE32_ALPHABET[(buffer << (5 - bitsLeft)) & 31];
  }
  return output;
}

/** Decodes a base32 string back to bytes. Returns null on bad input. */
export function base32Decode(text: string): Buffer | null {
  const cleaned = text.replace(/=+$/g, "").toUpperCase();
  let buffer = 0;
  let bitsLeft = 0;
  const bytes: number[] = [];
  for (const char of cleaned) {
    const value = BASE32_ALPHABET.indexOf(char);
    if (value === -1) {
      return null;
    }
    buffer = (buffer << 5) | value;
    bitsLeft += 5;
    if (bitsLeft >= 8) {
      bitsLeft -= 8;
      bytes.push((buffer >> bitsLeft) & 255);
    }
  }
  return Buffer.from(bytes);
}

/** A fresh 20-byte secret, base32-encoded (32 characters). */
export function generateSecret(): string {
  return base32Encode(randomBytes(20));
}

/** The otpauth URL the user adds to their authenticator app. */
export function buildOtpAuthUrl(secret: string, email: string): string {
  const label = `${encodeURIComponent(ISSUER)}:${encodeURIComponent(email)}`;
  return (
    `otpauth://totp/${label}` +
    `?secret=${secret}&issuer=${encodeURIComponent(ISSUER)}`
  );
}

function codeForCounter(secret: string, counter: number): string | null {
  const key = base32Decode(secret);
  if (!key) {
    return null;
  }
  const counterBuffer = Buffer.alloc(8);
  // High 32 bits are zero for any realistic counter; write the low half.
  counterBuffer.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuffer.writeUInt32BE(counter >>> 0, 4);
  const hmac = createHmac("sha1", key).update(counterBuffer).digest();
  // Dynamic truncation (RFC 4226): the low nibble of the last byte picks
  // the offset, then 31 bits of the hash become the code.
  const offset = hmac[hmac.length - 1] & 0x0f;
  const value =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(value % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, "0");
}

/** The 6-digit code for a moment in time (defaults to now). */
export function totpCode(secret: string, nowMs: number = Date.now()): string | null {
  const counter = Math.floor(nowMs / 1000 / TOTP_STEP_SECONDS);
  return codeForCounter(secret, counter);
}

/**
 * Checks a code against the current 30-second step and one step either
 * side, so a code typed just as the window rolls over still works.
 */
export function verifyTotp(
  secret: string,
  code: string,
  nowMs: number = Date.now()
): boolean {
  if (!/^[0-9]{6}$/.test(code)) {
    return false;
  }
  const counter = Math.floor(nowMs / 1000 / TOTP_STEP_SECONDS);
  for (let step = -TOTP_WINDOW_STEPS; step <= TOTP_WINDOW_STEPS; step += 1) {
    const expected = codeForCounter(secret, counter + step);
    if (expected !== null && timingSafeEqual(Buffer.from(expected), Buffer.from(code))) {
      return true;
    }
  }
  return false;
}

const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Ten one-time recovery codes, 8 characters each. Only the caller stores
 * them — hash each one with hashRecoveryCode before saving, and show the
 * plain codes to the user exactly once.
 */
export function generateRecoveryCodes(): string[] {
  const codes: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    let code = "";
    for (let j = 0; j < 8; j += 1) {
      code += RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)];
    }
    codes.push(code);
  }
  return codes;
}

export function hashRecoveryCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

/** Timing-safe check of a recovery code against a stored SHA-256 hash. */
export function recoveryCodeMatches(code: string, storedHash: string): boolean {
  const hash = createHash("sha256").update(code).digest("hex");
  if (hash.length !== storedHash.length) {
    return false;
  }
  return timingSafeEqual(Buffer.from(hash), Buffer.from(storedHash));
}
