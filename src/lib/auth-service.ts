import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { User } from "@prisma/client";
import { logAudit } from "./audit";
import type { AuthDb } from "./db";
import type { RequestMeta } from "./http";
import { consumeMfaChallenge, createMfaChallenge } from "./mfa-challenge";
import { hashPassword, passwordProblems, verifyPassword } from "./password";
import {
  AuthError,
  createSession,
  getSessionFromCookie,
  listActiveSessions,
  parseSessionCookie,
  requireAuth,
  revokeAllSessions,
  revokeSession,
  revokeSessionById,
  type ListedSession,
} from "./session";
import {
  buildOtpAuthUrl,
  generateRecoveryCodes,
  generateSecret,
  hashRecoveryCode,
  recoveryCodeMatches,
  verifyTotp,
} from "./totp";
import {
  ValidationError,
  requireEmail,
  requireSixDigitCode,
  requireString,
} from "./validate";

/**
 * Auth business logic. Route handlers are thin wrappers around these
 * functions: they parse the request, call one function, and translate the
 * result into a response. Keeping the logic here means tests can run the
 * whole register → login → logout flow against a fake database.
 */

export interface PublicUser {
  id: string;
  email: string;
  role: string;
  emailVerified: boolean;
  mfaEnabled: boolean;
  createdAt: Date;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    emailVerified: user.emailVerified,
    mfaEnabled: user.mfaEnabled,
    createdAt: user.createdAt,
  };
}

/**
 * The safe shape of a user for API responses: id, email, role, flags —
 * never passwordHash or mfaSecret. Every admin response uses this.
 */
export const toSafeUser = toPublicUser;

const EMAIL_CODE_TTL_MS = 15 * 60 * 1000;
const EMAIL_CODE_MAX_ATTEMPTS = 5;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function randomSixDigitCode(): string {
  return String(randomInt(100000, 1000000));
}

/**
 * Creates a fresh email verification code. Exported for tests only — it
 * is not an endpoint, and the plain code is never sent in an API response.
 * (No email provider is connected yet, so delivery is an open gap.)
 */
export async function createEmailVerificationCode(
  db: AuthDb,
  userId: string
): Promise<string> {
  // Only one code is live at a time: issuing a new one retires any
  // earlier code for this user, so a stale code cannot be guessed later.
  const existing = await db.emailVerificationCode.findMany({
    where: { userId },
  });
  for (const entry of existing) {
    if (entry.usedAt === null) {
      await db.emailVerificationCode.update({
        where: { id: entry.id },
        data: { usedAt: new Date() },
      });
    }
  }
  const code = randomSixDigitCode();
  await db.emailVerificationCode.create({
    data: {
      codeHash: sha256Hex(code),
      userId,
      expiresAt: new Date(Date.now() + EMAIL_CODE_TTL_MS),
    },
  });
  return code;
}

/** Creates a password reset token. Same note as above: tests only. */
export async function createPasswordResetToken(
  db: AuthDb,
  userId: string
): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await db.passwordResetToken.create({
    data: {
      tokenHash: sha256Hex(token),
      userId,
      expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    },
  });
  return token;
}

export async function registerUser(
  db: AuthDb,
  input: { email: string; password: string },
  meta: RequestMeta
): Promise<{ user: PublicUser; sessionToken: string }> {
  const email = requireEmail(input.email);
  const password = requireString(input.password, "password", { maxLength: 128 });
  const problems = passwordProblems(password);
  if (problems.length > 0) {
    throw new ValidationError(problems);
  }
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    throw new ValidationError([
      "An account with this email already exists.",
    ]);
  }
  const user = await db.user.create({
    data: { email, passwordHash: await hashPassword(password), role: "STUDENT" },
  });
  await createEmailVerificationCode(db, user.id);
  const { token } = await createSession(db, user.id, meta);
  await logAudit(db, {
    userId: user.id,
    type: "register",
    outcome: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { user: toPublicUser(user), sessionToken: token };
}

export type LoginResult =
  | { mfaRequired: true; challengeId: string }
  | { mfaRequired: false; user: PublicUser; sessionToken: string };

export async function loginUser(
  db: AuthDb,
  input: { email: string; password: string },
  meta: RequestMeta
): Promise<LoginResult> {
  const email = requireEmail(input.email);
  const password = requireString(input.password, "password", { maxLength: 128 });
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    await logAudit(db, {
      userId: user?.id ?? null,
      type: "login",
      outcome: "failure",
      ip: meta.ip,
      userAgent: meta.userAgent,
      severity: "warning",
    });
    throw new AuthError(401, "Email or password is incorrect.");
  }
  if (user.mfaEnabled) {
    // Step one of two: the caller must complete the MFA step next.
    return { mfaRequired: true, challengeId: createMfaChallenge(user.id) };
  }
  const { token } = await createSession(db, user.id, meta);
  await logAudit(db, {
    userId: user.id,
    type: "login",
    outcome: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { mfaRequired: false, user: toPublicUser(user), sessionToken: token };
}

export async function completeMfaLogin(
  db: AuthDb,
  input: { challengeId: string; code: string },
  meta: RequestMeta
): Promise<{ user: PublicUser; sessionToken: string }> {
  const challengeId = requireString(input.challengeId, "challengeId", {
    maxLength: 128,
  });
  const code = requireString(input.code, "code", { minLength: 6, maxLength: 8 });
  const userId = consumeMfaChallenge(challengeId);
  if (!userId) {
    throw new AuthError(
      401,
      "This sign-in step has expired. Please sign in again."
    );
  }
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user || !user.mfaEnabled || !user.mfaSecret) {
    throw new AuthError(
      401,
      "Multi-factor authentication is not set up for this account."
    );
  }
  let usedRecoveryCode = false;
  if (code.length === 8) {
    const codes = await db.mfaRecoveryCode.findMany({
      where: { userId: user.id },
    });
    const match = codes.find(
      (entry) =>
        entry.usedAt === null && recoveryCodeMatches(code, entry.codeHash)
    );
    if (match) {
      await db.mfaRecoveryCode.update({
        where: { id: match.id },
        data: { usedAt: new Date() },
      });
      usedRecoveryCode = true;
      await logAudit(db, {
        userId: user.id,
        type: "recovery_code_use",
        outcome: "success",
        ip: meta.ip,
        userAgent: meta.userAgent,
      });
    }
  }
  if (!usedRecoveryCode && !verifyTotp(user.mfaSecret, code)) {
    await logAudit(db, {
      userId: user.id,
      type: "login",
      outcome: "failure",
      ip: meta.ip,
      userAgent: meta.userAgent,
      severity: "warning",
      metadata: { reason: "bad_totp_code" },
    });
    throw new AuthError(401, "That code is not correct. Please try again.");
  }
  const { token } = await createSession(db, user.id, meta);
  await logAudit(db, {
    userId: user.id,
    type: "login",
    outcome: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
    metadata: { mfa: true, recoveryCode: usedRecoveryCode },
  });
  return { user: toPublicUser(user), sessionToken: token };
}

export async function logoutUser(
  db: AuthDb,
  cookieHeader: string | null,
  meta: RequestMeta
): Promise<void> {
  const token = parseSessionCookie(cookieHeader);
  if (!token) {
    return;
  }
  const found = await getSessionFromCookie(db, cookieHeader);
  await revokeSession(db, token);
  await logAudit(db, {
    userId: found?.user.id ?? null,
    type: "logout",
    outcome: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
}

export async function logoutAllUser(
  db: AuthDb,
  cookieHeader: string | null,
  meta: RequestMeta
): Promise<PublicUser> {
  const { user } = await requireAuth(db, cookieHeader);
  await revokeAllSessions(db, user.id);
  await logAudit(db, {
    userId: user.id,
    type: "session_revoke",
    outcome: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
    metadata: { scope: "all_sessions" },
  });
  return toPublicUser(user);
}

export async function getCurrentUser(
  db: AuthDb,
  cookieHeader: string | null
): Promise<PublicUser> {
  const { user } = await requireAuth(db, cookieHeader);
  return toPublicUser(user);
}

export async function requestPasswordReset(
  db: AuthDb,
  input: { email: string },
  meta: RequestMeta
): Promise<{ ok: true }> {
  const email = requireEmail(input.email);
  const user = await db.user.findUnique({ where: { email } });
  if (user) {
    const token = await createPasswordResetToken(db, user.id);
    // No email provider is connected yet, so nothing is actually sent.
    // The token is printed to the server log in development only, so the
    // flow can still be tried out locally.
    console.warn(
      "[auth] No email provider connected: password reset email was not sent."
    );
    if (process.env.NODE_ENV === "development") {
      console.log(
        `[auth] Development only — password reset token for ${email}: ${token}`
      );
    }
  }
  // The answer is the same whether the account exists or not, so the
  // endpoint cannot be used to probe for registered emails.
  await logAudit(db, {
    userId: user?.id ?? null,
    type: "password_reset_request",
    outcome: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { ok: true };
}

export async function resetPassword(
  db: AuthDb,
  input: { token: string; newPassword: string },
  meta: RequestMeta
): Promise<{ ok: true }> {
  const token = requireString(input.token, "token", { maxLength: 128 });
  const newPassword = requireString(input.newPassword, "newPassword", {
    maxLength: 128,
  });
  const problems = passwordProblems(newPassword);
  if (problems.length > 0) {
    throw new ValidationError(problems);
  }
  const record = await db.passwordResetToken.findUnique({
    where: { tokenHash: sha256Hex(token) },
  });
  if (
    !record ||
    record.usedAt !== null ||
    record.expiresAt.getTime() <= Date.now()
  ) {
    throw new AuthError(
      400,
      "This reset link is invalid or has expired. Please request a new one."
    );
  }
  const user = await db.user.findUnique({ where: { id: record.userId } });
  if (!user) {
    throw new AuthError(
      400,
      "This reset link is invalid or has expired. Please request a new one."
    );
  }
  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(newPassword) },
  });
  await db.passwordResetToken.update({
    where: { id: record.id },
    data: { usedAt: new Date() },
  });
  // A password change ends every session, including stolen ones.
  await revokeAllSessions(db, user.id);
  await logAudit(db, {
    userId: user.id,
    type: "password_reset_complete",
    outcome: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { ok: true };
}

export async function verifyEmail(
  db: AuthDb,
  cookieHeader: string | null,
  input: { code: string },
  meta: RequestMeta
): Promise<{ ok: true }> {
  const { user } = await requireAuth(db, cookieHeader);
  const code = requireSixDigitCode(input.code);
  const codes = await db.emailVerificationCode.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  const latest = codes.find(
    (entry) =>
      entry.usedAt === null && entry.expiresAt.getTime() > Date.now()
  );
  if (!latest) {
    await logAudit(db, {
      userId: user.id,
      type: "email_verify",
      outcome: "failure",
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    throw new AuthError(
      400,
      "There is no active verification code for this account."
    );
  }
  const attempts = latest.attempts + 1;
  const expected = Buffer.from(sha256Hex(code));
  const actual = Buffer.from(latest.codeHash);
  const matches =
    expected.length === actual.length &&
    timingSafeEqual(expected, actual);
  if (!matches) {
    await db.emailVerificationCode.update({
      where: { id: latest.id },
      data: { attempts },
    });
    if (attempts >= EMAIL_CODE_MAX_ATTEMPTS) {
      // Too many wrong guesses: the code is dead, ask for a fresh one.
      await db.emailVerificationCode.update({
        where: { id: latest.id },
        data: { usedAt: new Date() },
      });
    }
    await logAudit(db, {
      userId: user.id,
      type: "email_verify",
      outcome: "failure",
      ip: meta.ip,
      userAgent: meta.userAgent,
      severity: "warning",
    });
    throw new AuthError(401, "That code is not correct. Please try again.");
  }
  await db.emailVerificationCode.update({
    where: { id: latest.id },
    data: { usedAt: new Date(), attempts },
  });
  await db.user.update({
    where: { id: user.id },
    data: { emailVerified: true },
  });
  await logAudit(db, {
    userId: user.id,
    type: "email_verify",
    outcome: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { ok: true };
}

/**
 * Starts MFA setup: generates a secret and stores it on the user row.
 * Honest limitation: the secret is stored as-is in the database (the
 * table has no encryption-at-rest beyond what the database provides), and
 * it is returned exactly once, in this call. It never appears in any
 * other response, log, or audit row.
 */
export async function setupMfa(
  db: AuthDb,
  cookieHeader: string | null,
  meta: RequestMeta
): Promise<{ secret: string; otpauthUrl: string }> {
  const { user } = await requireAuth(db, cookieHeader);
  if (user.mfaEnabled) {
    throw new ValidationError([
      "Multi-factor authentication is already enabled.",
    ]);
  }
  const secret = generateSecret();
  await db.user.update({
    where: { id: user.id },
    data: { mfaSecret: secret },
  });
  await logAudit(db, {
    userId: user.id,
    type: "mfa_setup",
    outcome: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { secret, otpauthUrl: buildOtpAuthUrl(secret, user.email) };
}

export async function confirmMfa(
  db: AuthDb,
  cookieHeader: string | null,
  input: { code: string },
  meta: RequestMeta
): Promise<{ recoveryCodes: string[]; sessionToken: string }> {
  const { user } = await requireAuth(db, cookieHeader);
  const code = requireSixDigitCode(input.code);
  if (!user.mfaSecret) {
    throw new AuthError(400, "Set up multi-factor authentication first.");
  }
  if (user.mfaEnabled) {
    throw new ValidationError([
      "Multi-factor authentication is already enabled.",
    ]);
  }
  if (!verifyTotp(user.mfaSecret, code)) {
    await logAudit(db, {
      userId: user.id,
      type: "mfa_confirm",
      outcome: "failure",
      ip: meta.ip,
      userAgent: meta.userAgent,
      severity: "warning",
    });
    throw new AuthError(401, "That code is not correct. Please try again.");
  }
  await db.user.update({
    where: { id: user.id },
    data: { mfaEnabled: true },
  });
  const recoveryCodes = generateRecoveryCodes();
  await db.mfaRecoveryCode.deleteMany({ where: { userId: user.id } });
  await db.mfaRecoveryCode.createMany({
    data: recoveryCodes.map((recoveryCode) => ({
      userId: user.id,
      codeHash: hashRecoveryCode(recoveryCode),
    })),
  });
  // Enabling MFA changes the account's security state, so the current
  // session is replaced and every other session ends.
  await revokeAllSessions(db, user.id);
  const { token } = await createSession(db, user.id, meta);
  await logAudit(db, {
    userId: user.id,
    type: "mfa_confirm",
    outcome: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { recoveryCodes, sessionToken: token };
}

export async function disableMfa(
  db: AuthDb,
  cookieHeader: string | null,
  input: { password: string; code: string },
  meta: RequestMeta
): Promise<{ sessionToken: string }> {
  const { user } = await requireAuth(db, cookieHeader);
  const password = requireString(input.password, "password", { maxLength: 128 });
  const code = requireSixDigitCode(input.code);
  if (!user.mfaEnabled) {
    throw new ValidationError([
      "Multi-factor authentication is not enabled.",
    ]);
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    await logAudit(db, {
      userId: user.id,
      type: "mfa_disable",
      outcome: "failure",
      ip: meta.ip,
      userAgent: meta.userAgent,
      severity: "warning",
    });
    throw new AuthError(401, "Password is incorrect.");
  }
  if (!user.mfaSecret || !verifyTotp(user.mfaSecret, code)) {
    await logAudit(db, {
      userId: user.id,
      type: "mfa_disable",
      outcome: "failure",
      ip: meta.ip,
      userAgent: meta.userAgent,
      severity: "warning",
    });
    throw new AuthError(401, "That code is not correct. Please try again.");
  }
  await db.user.update({
    where: { id: user.id },
    data: { mfaEnabled: false, mfaSecret: null },
  });
  await db.mfaRecoveryCode.deleteMany({ where: { userId: user.id } });
  await revokeAllSessions(db, user.id);
  const { token } = await createSession(db, user.id, meta);
  await logAudit(db, {
    userId: user.id,
    type: "mfa_disable",
    outcome: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { sessionToken: token };
}

export async function regenerateRecoveryCodes(
  db: AuthDb,
  cookieHeader: string | null,
  input: { code: string },
  meta: RequestMeta
): Promise<{ recoveryCodes: string[] }> {
  const { user } = await requireAuth(db, cookieHeader);
  const code = requireSixDigitCode(input.code);
  if (!user.mfaEnabled || !user.mfaSecret) {
    throw new ValidationError([
      "Multi-factor authentication is not enabled.",
    ]);
  }
  if (!verifyTotp(user.mfaSecret, code)) {
    await logAudit(db, {
      userId: user.id,
      type: "recovery_codes_regenerated",
      outcome: "failure",
      ip: meta.ip,
      userAgent: meta.userAgent,
      severity: "warning",
    });
    throw new AuthError(401, "That code is not correct. Please try again.");
  }
  const recoveryCodes = generateRecoveryCodes();
  await db.mfaRecoveryCode.deleteMany({ where: { userId: user.id } });
  await db.mfaRecoveryCode.createMany({
    data: recoveryCodes.map((recoveryCode) => ({
      userId: user.id,
      codeHash: hashRecoveryCode(recoveryCode),
    })),
  });
  await logAudit(db, {
    userId: user.id,
    type: "recovery_codes_regenerated",
    outcome: "success",
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { recoveryCodes };
}

export async function listUserSessions(
  db: AuthDb,
  cookieHeader: string | null
): Promise<ListedSession[]> {
  const { user } = await requireAuth(db, cookieHeader);
  return listActiveSessions(db, user.id, parseSessionCookie(cookieHeader));
}

export async function revokeUserSession(
  db: AuthDb,
  cookieHeader: string | null,
  sessionId: string,
  meta: RequestMeta
): Promise<{ revokedCurrent: boolean }> {
  const { session, user } = await requireAuth(db, cookieHeader);
  const revoked = await revokeSessionById(db, user.id, sessionId);
  if (!revoked) {
    throw new AuthError(404, "That session was not found.");
  }
  await logAudit(db, {
    userId: user.id,
    type: "session_revoke",
    outcome: "success",
    resourceId: sessionId,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { revokedCurrent: session.id === sessionId };
}
