import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

function scryptAsync(
  password: string,
  salt: Buffer,
  keyLength: number
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      keyLength,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P },
      (error, key) => {
        if (error) {
          reject(error);
        } else {
          resolve(key);
        }
      }
    );
  });
}

// scrypt settings from the spec: N=16384, r=8, p=1, 64-byte key.
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH_BYTES = 64;
const SALT_LENGTH_BYTES = 16;

export const PASSWORD_MIN_LENGTH = 8;

/**
 * Lists every problem with a password. An empty list means it is fine.
 * Returning the problems (instead of a yes/no) lets the form tell the
 * user exactly what to fix.
 */
export function passwordProblems(password: string): string[] {
  const problems: string[] = [];
  if (password.length < PASSWORD_MIN_LENGTH) {
    problems.push(
      `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`
    );
  }
  if (!/[A-Za-z]/.test(password)) {
    problems.push("Password must contain at least one letter.");
  }
  if (!/[0-9]/.test(password)) {
    problems.push("Password must contain at least one digit.");
  }
  return problems;
}

/**
 * Hashes a password with scrypt and a fresh random salt.
 * Stored form: scrypt$<salt-hex>$<hash-hex>
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH_BYTES);
  const key = await scryptAsync(password, salt, KEY_LENGTH_BYTES);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

function parseStoredHash(storedHash: string): {
  salt: Buffer;
  hash: Buffer;
} | null {
  // Stored form: scrypt$<salt-hex>$<hash-hex>
  const parts = storedHash.split("$");
  if (parts.length === 3 && parts[0] === "scrypt") {
    return {
      salt: Buffer.from(parts[1], "hex"),
      hash: Buffer.from(parts[2], "hex"),
    };
  }
  return null;
}

/**
 * Checks a password against a stored hash. Uses a timing-safe compare so
 * the answer does not leak how close a guess was. Returns false for any
 * malformed stored value instead of throwing.
 */
export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  const parsed = parseStoredHash(storedHash);
  if (!parsed) {
    return false;
  }
  const key = await scryptAsync(password, parsed.salt, KEY_LENGTH_BYTES);
  if (key.length !== parsed.hash.length) {
    return false;
  }
  return timingSafeEqual(key, parsed.hash);
}
