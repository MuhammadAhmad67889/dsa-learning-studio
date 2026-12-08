import { describe, expect, it } from "vitest";
import {
  AuthError,
  createSession,
  getSessionByToken,
  getSessionFromCookie,
  listActiveSessions,
  requireAuth,
  revokeAllSessions,
  revokeSession,
  revokeSessionById,
  rotateSession,
} from "../src/lib/session";
import { FakeDb, TEST_META, cookieHeaderFor } from "./fake-db";

describe("sessions", () => {
  it("creates a session and looks it up by token", async () => {
    const db = new FakeDb();
    await db.user.create({
      data: {
        email: "a@example.com",
        passwordHash: "hash",
        role: "STUDENT",
      },
    });
    const userId = db.users[0].id;
    const { token, session } = await createSession(
      db.asAuthDb(),
      userId,
      TEST_META
    );
    expect(token.length).toBeGreaterThan(0);
    const found = await getSessionByToken(db.asAuthDb(), token);
    expect(found?.session.id).toBe(session.id);
    expect(found?.user.id).toBe(userId);
  });

  it("reads the token out of a cookie header", async () => {
    const db = new FakeDb();
    await db.user.create({
      data: { email: "a@example.com", passwordHash: "hash", role: "STUDENT" },
    });
    const userId = db.users[0].id;
    const { token } = await createSession(db.asAuthDb(), userId, TEST_META);
    const found = await getSessionFromCookie(
      db.asAuthDb(),
      `other=1; ${cookieHeaderFor(token)}; theme=dark`
    );
    expect(found?.user.id).toBe(userId);
    expect(await getSessionFromCookie(db.asAuthDb(), null)).toBeNull();
    expect(
      await getSessionFromCookie(db.asAuthDb(), "dsa_session=")
    ).toBeNull();
  });

  it("rejects an unknown token", async () => {
    const db = new FakeDb();
    expect(await getSessionByToken(db.asAuthDb(), "nope")).toBeNull();
  });

  it("rejects an expired session", async () => {
    const db = new FakeDb();
    await db.user.create({
      data: { email: "a@example.com", passwordHash: "hash", role: "STUDENT" },
    });
    const userId = db.users[0].id;
    const { token, session } = await createSession(
      db.asAuthDb(),
      userId,
      TEST_META
    );
    session.expiresAt = new Date(Date.now() - 1000);
    expect(await getSessionByToken(db.asAuthDb(), token)).toBeNull();
  });

  it("revokes a session, and revoking twice reports false the second time", async () => {
    const db = new FakeDb();
    await db.user.create({
      data: { email: "a@example.com", passwordHash: "hash", role: "STUDENT" },
    });
    const userId = db.users[0].id;
    const { token } = await createSession(db.asAuthDb(), userId, TEST_META);
    expect(await revokeSession(db.asAuthDb(), token)).toBe(true);
    expect(await getSessionByToken(db.asAuthDb(), token)).toBeNull();
    expect(await revokeSession(db.asAuthDb(), token)).toBe(false);
  });

  it("rotates a session: the old token dies, the new one works", async () => {
    const db = new FakeDb();
    await db.user.create({
      data: { email: "a@example.com", passwordHash: "hash", role: "STUDENT" },
    });
    const userId = db.users[0].id;
    const { token: oldToken } = await createSession(
      db.asAuthDb(),
      userId,
      TEST_META
    );
    const rotated = await rotateSession(db.asAuthDb(), oldToken, TEST_META);
    expect(rotated).not.toBeNull();
    expect(await getSessionByToken(db.asAuthDb(), oldToken)).toBeNull();
    expect(
      await getSessionByToken(db.asAuthDb(), rotated!.token)
    )?.not.toBeNull();
    expect(await rotateSession(db.asAuthDb(), "unknown", TEST_META)).toBeNull();
  });

  it("revoke-all ends every session for the user, and only that user", async () => {
    const db = new FakeDb();
    await db.user.create({
      data: { email: "a@example.com", passwordHash: "hash", role: "STUDENT" },
    });
    await db.user.create({
      data: { email: "b@example.com", passwordHash: "hash", role: "STUDENT" },
    });
    const [userA, userB] = db.users;
    const sessionA = await createSession(db.asAuthDb(), userA.id, TEST_META);
    const sessionB = await createSession(db.asAuthDb(), userB.id, TEST_META);
    const count = await revokeAllSessions(db.asAuthDb(), userA.id);
    expect(count).toBe(1);
    expect(await getSessionByToken(db.asAuthDb(), sessionA.token)).toBeNull();
    expect(await getSessionByToken(db.asAuthDb(), sessionB.token)).not.toBeNull();
  });

  it("requireAuth returns the user or throws a 401 AuthError", async () => {
    const db = new FakeDb();
    await db.user.create({
      data: { email: "a@example.com", passwordHash: "hash", role: "STUDENT" },
    });
    const userId = db.users[0].id;
    const { token } = await createSession(db.asAuthDb(), userId, TEST_META);
    const found = await requireAuth(db.asAuthDb(), cookieHeaderFor(token));
    expect(found.user.id).toBe(userId);
    await expect(requireAuth(db.asAuthDb(), null)).rejects.toBeInstanceOf(
      AuthError
    );
    await expect(requireAuth(db.asAuthDb(), null)).rejects.toMatchObject({
      status: 401,
    });
  });

  it("lists active sessions and marks the current one", async () => {
    const db = new FakeDb();
    await db.user.create({
      data: { email: "a@example.com", passwordHash: "hash", role: "STUDENT" },
    });
    const userId = db.users[0].id;
    const first = await createSession(db.asAuthDb(), userId, TEST_META);
    const second = await createSession(db.asAuthDb(), userId, TEST_META);
    await revokeSession(db.asAuthDb(), second.token);
    const listed = await listActiveSessions(
      db.asAuthDb(),
      userId,
      first.token
    );
    expect(listed).toHaveLength(1);
    expect(listed[0].current).toBe(true);
    expect(listed[0].id).toBe(first.session.id);
  });

  it("revokeSessionById refuses another user's session", async () => {
    const db = new FakeDb();
    await db.user.create({
      data: { email: "a@example.com", passwordHash: "hash", role: "STUDENT" },
    });
    await db.user.create({
      data: { email: "b@example.com", passwordHash: "hash", role: "STUDENT" },
    });
    const [userA, userB] = db.users;
    const sessionB = await createSession(db.asAuthDb(), userB.id, TEST_META);
    expect(
      await revokeSessionById(db.asAuthDb(), userA.id, sessionB.session.id)
    ).toBe(false);
    expect(
      await revokeSessionById(db.asAuthDb(), userB.id, sessionB.session.id)
    ).toBe(true);
  });
});
