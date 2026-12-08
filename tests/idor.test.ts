import { describe, expect, it } from "vitest";
import { registerUser } from "../src/lib/auth-service";
import {
  getAuthorizedUserForOwnerWithDb,
  getAuthorizedUserWithDb,
} from "../src/lib/authorize";
import { listUserSessions, revokeUserSession } from "../src/lib/auth-service";
import { FakeDb, TEST_META, cookieHeaderFor } from "./fake-db";

const PASSWORD = "learn-dsa-1";

async function twoStudents(): Promise<{
  db: FakeDb;
  tokenA: string;
  tokenB: string;
  idA: string;
  idB: string;
  sessionIdB: string;
}> {
  const db = new FakeDb();
  const a = await registerUser(
    db.asAuthDb(),
    { email: "a@example.com", password: PASSWORD },
    TEST_META
  );
  const b = await registerUser(
    db.asAuthDb(),
    { email: "b@example.com", password: PASSWORD },
    TEST_META
  );
  const sessionB = db.sessions.find(
    (session) => session.userId === b.user.id
  );
  return {
    db,
    tokenA: a.sessionToken,
    tokenB: b.sessionToken,
    idA: a.user.id,
    idB: b.user.id,
    sessionIdB: sessionB!.id,
  };
}

describe("ownership checks (IDOR)", () => {
  it("student A cannot use the authorize helper for student B's id", async () => {
    const { db, tokenA, idB } = await twoStudents();
    await expect(
      getAuthorizedUserForOwnerWithDb(
        db.asAuthDb(),
        cookieHeaderFor(tokenA),
        idB,
        "ADMIN"
      )
    ).rejects.toMatchObject({ status: 403 });
  });

  it("student A can use it for their own id", async () => {
    const { db, tokenA, idA } = await twoStudents();
    const found = await getAuthorizedUserForOwnerWithDb(
      db.asAuthDb(),
      cookieHeaderFor(tokenA),
      idA,
      "ADMIN"
    );
    expect(found.user.id).toBe(idA);
  });

  it("an admin can use it for another student's id", async () => {
    const { db, tokenB, idB } = await twoStudents();
    await db.user.update({ where: { id: idB }, data: { role: "ADMIN" } });
    const found = await getAuthorizedUserForOwnerWithDb(
      db.asAuthDb(),
      cookieHeaderFor(tokenB),
      "some-other-user",
      "ADMIN"
    );
    expect(found.user.id).toBe(idB);
  });

  it("a guest gets 401, not a hint about whose id it is", async () => {
    const { db, idB } = await twoStudents();
    await expect(
      getAuthorizedUserForOwnerWithDb(db.asAuthDb(), null, idB, "ADMIN")
    ).rejects.toMatchObject({ status: 401 });
  });
});

describe("sessions and profile are own-only", () => {
  it("student A lists only their own sessions", async () => {
    const { db, tokenA, tokenB } = await twoStudents();
    const sessionsA = await listUserSessions(
      db.asAuthDb(),
      cookieHeaderFor(tokenA)
    );
    expect(sessionsA).toHaveLength(1);
    const sessionsB = await listUserSessions(
      db.asAuthDb(),
      cookieHeaderFor(tokenB)
    );
    expect(sessionsB).toHaveLength(1);
    expect(sessionsA[0].id).not.toBe(sessionsB[0].id);
  });

  it("student A cannot revoke student B's session", async () => {
    const { db, tokenA, sessionIdB } = await twoStudents();
    await expect(
      revokeUserSession(
        db.asAuthDb(),
        cookieHeaderFor(tokenA),
        sessionIdB,
        TEST_META
      )
    ).rejects.toMatchObject({ status: 404 });
    const sessionB = db.sessions.find(
      (session) => session.id === sessionIdB
    );
    expect(sessionB?.revokedAt).toBeNull();
  });

  it("student A cannot read the admin area, and the admin check is server-side", async () => {
    const { db, tokenA } = await twoStudents();
    await expect(
      getAuthorizedUserWithDb(
        db.asAuthDb(),
        cookieHeaderFor(tokenA),
        "ADMIN"
      )
    ).rejects.toMatchObject({ status: 403 });
  });
});
