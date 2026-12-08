/**
 * Hand-rolled request validation. No validation library: every endpoint
 * declares the fields it accepts, and anything else is rejected, so a
 * caller cannot smuggle in fields like `role` (mass assignment).
 */

export class ValidationError extends Error {
  readonly problems: string[];

  constructor(problems: string[]) {
    super(problems.join(" "));
    this.name = "ValidationError";
    this.problems = problems;
  }
}

export class RequestBodyTooLargeError extends Error {
  constructor() {
    super("Request body is too large.");
    this.name = "RequestBodyTooLargeError";
  }
}

/** Largest JSON body the API accepts (100 KB). */
export const MAX_JSON_BODY_BYTES = 100_000;

export function isPlainObject(
  value: unknown
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Rejects any field that is not on the endpoint's allow-list.
 * Must run before the body is used, so unknown fields never reach the
 * database layer.
 */
export function assertNoUnknownFields(
  body: Record<string, unknown>,
  allowedFields: string[]
): void {
  const extra = Object.keys(body).filter(
    (key) => !allowedFields.includes(key)
  );
  if (extra.length > 0) {
    throw new ValidationError([
      `Unexpected field(s): ${extra.join(", ")}.`,
    ]);
  }
}

export function requireString(
  value: unknown,
  field: string,
  options?: { minLength?: number; maxLength?: number }
): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ValidationError([`${field} is required.`]);
  }
  const text = value.trim();
  if (options?.minLength !== undefined && text.length < options.minLength) {
    throw new ValidationError([
      `${field} must be at least ${options.minLength} characters long.`,
    ]);
  }
  if (options?.maxLength !== undefined && text.length > options.maxLength) {
    throw new ValidationError([
      `${field} must be at most ${options.maxLength} characters long.`,
    ]);
  }
  return text;
}

export function optionalString(
  value: unknown,
  field: string,
  options?: { maxLength?: number }
): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  return requireString(value, field, options);
}

/**
 * Simple email check: one @, something before and after it, a dot in the
 * domain part, no spaces, and a length cap. This is a shape check, not
 * proof the address exists — that is what email verification is for.
 */
export function requireEmail(value: unknown, field = "email"): string {
  const email = requireString(value, field, { maxLength: 254 });
  const lowered = email.toLowerCase();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(lowered)) {
    throw new ValidationError([`${field} must be a valid email address.`]);
  }
  return lowered;
}

export function requireIntInRange(
  value: unknown,
  field: string,
  min: number,
  max: number
): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new ValidationError([`${field} must be a whole number.`]);
  }
  if (value < min || value > max) {
    throw new ValidationError([
      `${field} must be between ${min} and ${max}.`,
    ]);
  }
  return value;
}

/** A 6-digit code, kept as a string so leading zeros survive. */
export function requireSixDigitCode(value: unknown, field = "code"): string {
  const code = requireString(value, field, { minLength: 6, maxLength: 6 });
  if (!/^[0-9]{6}$/.test(code)) {
    throw new ValidationError([`${field} must be a 6-digit code.`]);
  }
  return code;
}

/** Throws when a request body is over the size limit. */
export function checkBodySize(text: string): void {
  if (Buffer.byteLength(text, "utf8") > MAX_JSON_BODY_BYTES) {
    throw new RequestBodyTooLargeError();
  }
}
