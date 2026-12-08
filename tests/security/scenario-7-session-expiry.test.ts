// Scenario 7 — expired sessions are rejected.
// Covers the seventh required verification scenario: a session past
// its expiry, a revoked session, and a tampered token all fail auth,
// and logout-everywhere revokes every session a user holds — including
// ones created before the call — while leaving other users alone.

import { describe, expect, it } from "vitest";
import { logoutAllUser } from "../../src/lib/auth-service";
import {
  createSession,
  getSessionByToken,
  requireAuth,
  revokeSession,
} from "../../src/lib/session";
import { cookieHeaderFor, TEST_META } from "../fake-db";
import { twoStudents } from "./helpers";

describe("Scenario 7 — expired sessions are rejected", () => {
  it("a session past expiresAt is rejected with 401", async () => {
    const { db, idA, tokenA } = await twoStudents();
    const session = db.sessions.find((row) => row.userId === idA)!;
    session.expiresAt = new Date(Date.now() - 1000);
    await expect(
      requireAuth(db.asAuthDb(), cookieHeaderFor(tokenA))
    ).rejects.toMatchObject({ status: 401 });
    expect(await getSessionByToken(db.asAuthDb(), tokenA)).toBeNull();
  });

  it("a revoked session is rejected with 401", async () => {
    const { db, tokenA, cookieA } = await twoStudents();
    const revoked = await revokeSession(db.asAuthDb(), tokenA);
    expect(revoked).toBe(true);
    await expect(requireAuth(db.asAuthDb(), cookieA)).rejects.toMatchObject({
      status: 401,
    });
    expect(await getSessionByToken(db.asAuthDb(), tokenA)).toBeNull();
  });

  it("a tampered token is rejected with 401", async () => {
    const { db, idA, tokenA, cookieA } = await twoStudents();
    // Flip the last character: the stored hash no longer matches.
    const tampered =
      tokenA.slice(0, -1) + (tokenA.endsWith("0") ? "1" : "0");
    expect(tampered).not.toBe(tokenA);
    await expect(
      requireAuth(db.asAuthDb(), cookieHeaderFor(tampered))
    ).rejects.toMatchObject({ status: 401 });
    // A wholly invented token fails the same way.
    await expect(
      requireAuth(db.asAuthDb(), cookieHeaderFor("a".repeat(64)))
    ).rejects.toMatchObject({ status: 401 });
    // The real token still works: tampering broke only the copy.
    const found = await requireAuth(db.asAuthDb(), cookieA);
    expect(found.user.id).toBe(idA);
  });

  it("logout-everywhere revokes all of the user's sessions, including older ones", async () => {
    const { db, idA, idB, tokenA, cookieA, tokenB, cookieB } = await twoStudents();
    // A second, older session for A, created before the logout call.
    const older = await createSession(db.asAuthDb(), idA, TEST_META);
    const olderCookie = cookieHeaderFor(older.token);
    const result = await logoutAllUser(db.asAuthDb(), cookieA, TEST_META);
    expect(result.id).toBe(idA);
    await expect(requireAuth(db.asAuthDb(), cookieA)).rejects.toMatchObject({
      status: 401,
    });
    await expect(requireAuth(db.asAuthDb(), olderCookie)).rejects.toMatchObject({
      status: 401,
    });
    expect(await getSessionByToken(db.asAuthDb(), tokenA)).toBeNull();
    expect(await getSessionByToken(db.asAuthDb(), older.token)).toBeNull();
    // Student B is untouched.
    const stillThere = await requireAuth(db.asAuthDb(), cookieB);
    expect(stillThere.user.id).toBe(idB);
    expect(await getSessionByToken(db.asAuthDb(), tokenB)).not.toBeNull();
  });

  it("a session with no cookie at all is rejected with 401", async () => {
    const { db } = await twoStudents();
    await expect(requireAuth(db.asAuthDb(), null)).rejects.toMatchObject({
      status: 401,
    });
    await expect(requireAuth(db.asAuthDb(), "")).rejects.toMatchObject({
      status: 401,
    });
  });
});
