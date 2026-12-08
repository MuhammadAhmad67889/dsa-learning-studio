import { describe, expect, it } from "vitest";
import {
  completeMfaLogin,
  confirmMfa,
  createEmailVerificationCode,
  createPasswordResetToken,
  getCurrentUser,
  loginUser,
  logoutAllUser,
  logoutUser,
  registerUser,
  requestPasswordReset,
  resetPassword,
  setupMfa,
  verifyEmail,
} from "../src/lib/auth-service";
import { AuthError, getSessionByToken } from "../src/lib/session";
import { totpCode } from "../src/lib/totp";
import { TokenBucketRateLimiter, LOGIN_RATE_LIMIT } from "../src/lib/rate-limit";
import { ValidationError } from "../src/lib/validate";
import { clearMfaChallenges } from "../src/lib/mfa-challenge";
import { FakeDb, TEST_META, cookieHeaderFor } from "./fake-db";

const EMAIL = "student@example.com";
const PASSWORD = "learn-dsa-1";

async function registeredDb(): Promise<{
  db: FakeDb;
  sessionToken: string;
}> {
  const db = new FakeDb();
  const { sessionToken } = await registerUser(
    db.asAuthDb(),
    { email: EMAIL, password: PASSWORD },
    TEST_META
  );
  return { db, sessionToken };
}

describe("register → login → me → logout", () => {
  it("runs the full flow, and the session works until logout", async () => {
    const { db, sessionToken } = await registeredDb();
    const me = await getCurrentUser(
      db.asAuthDb(),
      cookieHeaderFor(sessionToken)
    );
    expect(me.email).toBe(EMAIL);
    expect(me.role).toBe("STUDENT");
    expect(me.emailVerified).toBe(false);
    expect("passwordHash" in me).toBe(false);

    const login = await loginUser(
      db.asAuthDb(),
      { email: EMAIL, password: PASSWORD },
      TEST_META
    );
    expect(login.mfaRequired).toBe(false);

    await logoutUser(db.asAuthDb(), cookieHeaderFor(sessionToken), TEST_META);
    await expect(
      getCurrentUser(db.asAuthDb(), cookieHeaderFor(sessionToken))
    ).rejects.toBeInstanceOf(AuthError);
    await expect(
      getCurrentUser(db.asAuthDb(), cookieHeaderFor(sessionToken))
    ).rejects.toMatchObject({ status: 401 });
  });

  it("rejects a second account with the same email", async () => {
    const { db } = await registeredDb();
    await expect(
      registerUser(db.asAuthDb(), { email: EMAIL, password: PASSWORD }, TEST_META)
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects a weak password at registration", async () => {
    const db = new FakeDb();
    await expect(
      registerUser(
        db.asAuthDb(),
        { email: "new@example.com", password: "short" },
        TEST_META
      )
    ).rejects.toBeInstanceOf(ValidationError);
    expect(db.users).toHaveLength(0);
  });

  it("rejects a wrong password and an unknown email with the same 401", async () => {
    const { db } = await registeredDb();
    await expect(
      loginUser(db.asAuthDb(), { email: EMAIL, password: "wrong-pass-1" }, TEST_META)
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      loginUser(
        db.asAuthDb(),
        { email: "nobody@example.com", password: PASSWORD },
        TEST_META
      )
    ).rejects.toMatchObject({ status: 401 });
    const failures = db.auditEvents.filter(
      (event) => event.type === "login" && event.outcome === "failure"
    );
    expect(failures).toHaveLength(2);
  });

  it("logs out everywhere: every session stops working", async () => {
    const { db, sessionToken } = await registeredDb();
    const second = await loginUser(
      db.asAuthDb(),
      { email: EMAIL, password: PASSWORD },
      TEST_META
    );
    if (second.mfaRequired) {
      throw new Error("MFA should not be required here");
    }
    await logoutAllUser(db.asAuthDb(), cookieHeaderFor(sessionToken), TEST_META);
    expect(await getSessionByToken(db.asAuthDb(), sessionToken)).toBeNull();
    expect(await getSessionByToken(db.asAuthDb(), second.sessionToken)).toBeNull();
  });

  it("writes audit rows for register and login", async () => {
    const { db } = await registeredDb();
    await loginUser(db.asAuthDb(), { email: EMAIL, password: PASSWORD }, TEST_META);
    const types = db.auditEvents.map((event) => event.type);
    expect(types).toContain("register");
    expect(types).toContain("login");
    // No audit row ever carries a password, token, or secret.
    for (const event of db.auditEvents) {
      expect(JSON.stringify(event)).not.toContain(PASSWORD);
    }
  });
});

describe("login rate limit policy", () => {
  it("allows 5 attempts per window, then blocks", () => {
    const limiter = new TokenBucketRateLimiter();
    for (let i = 0; i < LOGIN_RATE_LIMIT.limit; i += 1) {
      expect(
        limiter.check(
          "login:1.2.3.4",
          LOGIN_RATE_LIMIT.limit,
          LOGIN_RATE_LIMIT.windowMs
        ).allowed
      ).toBe(true);
    }
    const blocked = limiter.check(
      "login:1.2.3.4",
      LOGIN_RATE_LIMIT.limit,
      LOGIN_RATE_LIMIT.windowMs
    );
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});

describe("password reset flow", () => {
  it("resets the password, ends old sessions, and the token works once", async () => {
    const { db, sessionToken } = await registeredDb();
    const token = await createPasswordResetToken(
      db.asAuthDb(),
      db.users[0].id
    );
    await resetPassword(
      db.asAuthDb(),
      { token, newPassword: "brand-new-1" },
      TEST_META
    );
    // The old session is dead.
    expect(await getSessionByToken(db.asAuthDb(), sessionToken)).toBeNull();
    // The new password works, the old one does not.
    const login = await loginUser(
      db.asAuthDb(),
      { email: EMAIL, password: "brand-new-1" },
      TEST_META
    );
    expect(login.mfaRequired).toBe(false);
    await expect(
      loginUser(db.asAuthDb(), { email: EMAIL, password: PASSWORD }, TEST_META)
    ).rejects.toMatchObject({ status: 401 });
    // The token cannot be reused.
    await expect(
      resetPassword(
        db.asAuthDb(),
        { token, newPassword: "another-new-1" },
        TEST_META
      )
    ).rejects.toMatchObject({ status: 400 });
  });

  it("rejects an unknown reset token", async () => {
    const { db } = await registeredDb();
    await expect(
      resetPassword(
        db.asAuthDb(),
        { token: "no-such-token", newPassword: "brand-new-1" },
        TEST_META
      )
    ).rejects.toMatchObject({ status: 400 });
  });

  it("answers the same way for an unknown email (no enumeration)", async () => {
    const db = new FakeDb();
    const result = await requestPasswordReset(
      db.asAuthDb(),
      { email: "ghost@example.com" },
      TEST_META
    );
    expect(result.ok).toBe(true);
    expect(db.passwordResetTokens).toHaveLength(0);
  });
});

describe("email verification", () => {
  it("verifies with the right code", async () => {
    const { db, sessionToken } = await registeredDb();
    const code = await createEmailVerificationCode(
      db.asAuthDb(),
      db.users[0].id
    );
    const result = await verifyEmail(
      db.asAuthDb(),
      cookieHeaderFor(sessionToken),
      { code },
      TEST_META
    );
    expect(result.ok).toBe(true);
    expect(db.users[0].emailVerified).toBe(true);
  });

  it("rejects a wrong code, and five wrong guesses kill the code", async () => {
    const { db, sessionToken } = await registeredDb();
    const code = await createEmailVerificationCode(
      db.asAuthDb(),
      db.users[0].id
    );
    const wrongCode = code === "000000" ? "000001" : "000000";
    for (let i = 0; i < 5; i += 1) {
      await expect(
        verifyEmail(
          db.asAuthDb(),
          cookieHeaderFor(sessionToken),
          { code: wrongCode },
          TEST_META
        )
      ).rejects.toMatchObject({ status: 401 });
    }
    // Even the right code is dead now.
    await expect(
      verifyEmail(
        db.asAuthDb(),
        cookieHeaderFor(sessionToken),
        { code },
        TEST_META
      )
    ).rejects.toMatchObject({ status: 400 });
    expect(db.users[0].emailVerified).toBe(false);
  });
});

describe("MFA flow", () => {
  it("sets up, confirms, and then requires a code at login", async () => {
    clearMfaChallenges();
    const { db, sessionToken } = await registeredDb();
    const cookie = cookieHeaderFor(sessionToken);
    const setup = await setupMfa(db.asAuthDb(), cookie, TEST_META);
    expect(setup.secret.length).toBe(32);
    expect(setup.otpauthUrl).toContain(setup.secret);

    const code = totpCode(setup.secret)!;
    const confirmed = await confirmMfa(
      db.asAuthDb(),
      cookie,
      { code },
      TEST_META
    );
    expect(confirmed.recoveryCodes).toHaveLength(10);
    expect(db.users[0].mfaEnabled).toBe(true);

    // The old session was rotated when MFA was confirmed.
    expect(await getSessionByToken(db.asAuthDb(), sessionToken)).toBeNull();
    const newCookie = cookieHeaderFor(confirmed.sessionToken);
    expect(
      await getCurrentUser(db.asAuthDb(), newCookie)
    ).toMatchObject({ email: EMAIL });

    // Login now asks for the second step.
    const login = await loginUser(
      db.asAuthDb(),
      { email: EMAIL, password: PASSWORD },
      TEST_META
    );
    expect(login.mfaRequired).toBe(true);
    if (!login.mfaRequired) {
      throw new Error("MFA should be required here");
    }
    await expect(
      completeMfaLogin(
        db.asAuthDb(),
        { challengeId: login.challengeId, code: "000000" },
        TEST_META
      )
    ).rejects.toMatchObject({ status: 401 });

    // A fresh challenge plus the right code signs in.
    const secondLogin = await loginUser(
      db.asAuthDb(),
      { email: EMAIL, password: PASSWORD },
      TEST_META
    );
    if (!secondLogin.mfaRequired) {
      throw new Error("MFA should be required here");
    }
    const completed = await completeMfaLogin(
      db.asAuthDb(),
      {
        challengeId: secondLogin.challengeId,
        code: totpCode(setup.secret)!,
      },
      TEST_META
    );
    expect(completed.user.email).toBe(EMAIL);
  });

  it("accepts a recovery code once, then never again", async () => {
    clearMfaChallenges();
    const { db, sessionToken } = await registeredDb();
    const cookie = cookieHeaderFor(sessionToken);
    const setup = await setupMfa(db.asAuthDb(), cookie, TEST_META);
    const confirmed = await confirmMfa(
      db.asAuthDb(),
      cookie,
      { code: totpCode(setup.secret)! },
      TEST_META
    );
    const recoveryCode = confirmed.recoveryCodes[0];

    const firstLogin = await loginUser(
      db.asAuthDb(),
      { email: EMAIL, password: PASSWORD },
      TEST_META
    );
    if (!firstLogin.mfaRequired) {
      throw new Error("MFA should be required here");
    }
    const completed = await completeMfaLogin(
      db.asAuthDb(),
      { challengeId: firstLogin.challengeId, code: recoveryCode },
      TEST_META
    );
    expect(completed.user.email).toBe(EMAIL);
    expect(
      db.mfaRecoveryCodes.find((entry) => entry.usedAt !== null)
    ).toBeDefined();

    const secondLogin = await loginUser(
      db.asAuthDb(),
      { email: EMAIL, password: PASSWORD },
      TEST_META
    );
    if (!secondLogin.mfaRequired) {
      throw new Error("MFA should be required here");
    }
    await expect(
      completeMfaLogin(
        db.asAuthDb(),
        { challengeId: secondLogin.challengeId, code: recoveryCode },
        TEST_META
      )
    ).rejects.toMatchObject({ status: 401 });
  });

  it("rejects a wrong code at MFA confirmation", async () => {
    const { db, sessionToken } = await registeredDb();
    await setupMfa(db.asAuthDb(), cookieHeaderFor(sessionToken), TEST_META);
    await expect(
      confirmMfa(
        db.asAuthDb(),
        cookieHeaderFor(sessionToken),
        { code: "000000" },
        TEST_META
      )
    ).rejects.toMatchObject({ status: 401 });
    expect(db.users[0].mfaEnabled).toBe(false);
  });
});
