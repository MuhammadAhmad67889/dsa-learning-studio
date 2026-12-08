import { describe, expect, it } from "vitest";
import {
  changeUserRole,
  getAdminHealth,
  getAdminOverview,
  getSecurityEvents,
  listAdminSessions,
  listAdminUsers,
  revokeAdminSession,
} from "../src/lib/admin-service";
import { logAudit } from "../src/lib/audit";
import { loginUser, registerUser } from "../src/lib/auth-service";
import { getAuthorizedUserWithDb } from "../src/lib/authorize";
import { logContentChange } from "../src/lib/content";
import { FakeDb, TEST_META, cookieHeaderFor } from "./fake-db";

const PASSWORD = "learn-dsa-1";

interface Account {
  id: string;
  email: string;
  role: string;
  sessionToken: string;
}

/** Registers a user and sets their role, returning the live session. */
async function makeAccount(
  db: FakeDb,
  email: string,
  role: string
): Promise<Account> {
  const { user, sessionToken } = await registerUser(
    db.asAuthDb(),
    { email, password: PASSWORD },
    TEST_META
  );
  if (role !== "STUDENT") {
    await db.user.update({ where: { id: user.id }, data: { role } });
  }
  return { id: user.id, email, role, sessionToken };
}

async function seededDb(): Promise<{
  db: FakeDb;
  admin: Account;
  instructor: Account;
  student: Account;
}> {
  const db = new FakeDb();
  const admin = await makeAccount(db, "admin@example.com", "ADMIN");
  const instructor = await makeAccount(
    db,
    "teacher@example.com",
    "INSTRUCTOR"
  );
  const student = await makeAccount(db, "student@example.com", "STUDENT");
  return { db, admin, instructor, student };
}

describe("admin routes reject non-admins", () => {
  it("a student calling an admin-only check gets 403", async () => {
    const { db, student } = await seededDb();
    await expect(
      getAuthorizedUserWithDb(
        db.asAuthDb(),
        cookieHeaderFor(student.sessionToken),
        "ADMIN"
      )
    ).rejects.toMatchObject({ status: 403 });
  });

  it("a guest (no session) gets 401", async () => {
    const { db } = await seededDb();
    await expect(
      getAuthorizedUserWithDb(db.asAuthDb(), null, "ADMIN")
    ).rejects.toMatchObject({ status: 401 });
  });

  it("a student cannot change anyone's role", async () => {
    const { db, student, instructor } = await seededDb();
    await expect(
      changeUserRole(
        db.asAdminDb(),
        { id: student.id, role: student.role },
        instructor.id,
        "ADMIN",
        TEST_META
      )
    ).rejects.toMatchObject({ status: 403 });
  });

  it("an instructor cannot change anyone's role either", async () => {
    const { db, instructor, student } = await seededDb();
    await expect(
      changeUserRole(
        db.asAdminDb(),
        { id: instructor.id, role: instructor.role },
        student.id,
        "ADMIN",
        TEST_META
      )
    ).rejects.toMatchObject({ status: 403 });
  });
});

describe("admin user list", () => {
  it("returns safe users only — no passwordHash or mfaSecret", async () => {
    const { db } = await seededDb();
    const result = await listAdminUsers(db.asAdminDb(), {});
    expect(result.total).toBe(3);
    for (const user of result.users) {
      expect("passwordHash" in user).toBe(false);
      expect("mfaSecret" in user).toBe(false);
      expect(user.email).toBeTruthy();
    }
  });

  it("filters by role and searches by email", async () => {
    const { db } = await seededDb();
    const admins = await listAdminUsers(db.asAdminDb(), { role: "ADMIN" });
    expect(admins.total).toBe(1);
    expect(admins.users[0].email).toBe("admin@example.com");

    const searched = await listAdminUsers(db.asAdminDb(), {
      search: "TEACHER",
    });
    expect(searched.total).toBe(1);
    expect(searched.users[0].email).toBe("teacher@example.com");

    const none = await listAdminUsers(db.asAdminDb(), {
      search: "nobody-here",
    });
    expect(none.total).toBe(0);
  });

  it("paginates", async () => {
    const { db } = await seededDb();
    const page = await listAdminUsers(db.asAdminDb(), {
      page: 2,
      pageSize: 2,
    });
    expect(page.users).toHaveLength(1);
    expect(page.total).toBe(3);
    expect(page.totalPages).toBe(2);
  });
});

describe("admin role changes", () => {
  it("an admin can promote a student, and a role_change audit event is written", async () => {
    const { db, admin, student } = await seededDb();
    const before = db.auditEvents.filter(
      (event) => event.type === "role_change"
    ).length;
    const updated = await changeUserRole(
      db.asAdminDb(),
      { id: admin.id, role: admin.role },
      student.id,
      "INSTRUCTOR",
      TEST_META
    );
    expect(updated.role).toBe("INSTRUCTOR");
    expect("passwordHash" in updated).toBe(false);
    const roleChanges = db.auditEvents.filter(
      (event) => event.type === "role_change"
    );
    expect(roleChanges).toHaveLength(before + 1);
    expect(roleChanges[roleChanges.length - 1].userId).toBe(admin.id);
    expect(roleChanges[roleChanges.length - 1].resourceId).toBe(student.id);
  });

  it("an admin cannot demote themselves", async () => {
    const { db, admin } = await seededDb();
    await expect(
      changeUserRole(
        db.asAdminDb(),
        { id: admin.id, role: admin.role },
        admin.id,
        "STUDENT",
        TEST_META
      )
    ).rejects.toMatchObject({ status: 403 });
    const kept = await db.user.findUnique({ where: { id: admin.id } });
    expect(kept?.role).toBe("ADMIN");
  });

  it("the last admin's role cannot be changed", async () => {
    const { db, admin } = await seededDb();
    // The actor here is a second admin row that does not exist in the
    // database, so only the last-admin guard can fire — in production
    // the self-demotion guard fires first for the same situation.
    await expect(
      changeUserRole(
        db.asAdminDb(),
        { id: "another-admin", role: "ADMIN" },
        admin.id,
        "STUDENT",
        TEST_META
      )
    ).rejects.toMatchObject({ status: 403 });
    const kept = await db.user.findUnique({ where: { id: admin.id } });
    expect(kept?.role).toBe("ADMIN");
  });

  it("demoting one admin works while another admin remains", async () => {
    const { db, admin } = await seededDb();
    const second = await makeAccount(db, "admin2@example.com", "ADMIN");
    const updated = await changeUserRole(
      db.asAdminDb(),
      { id: admin.id, role: admin.role },
      second.id,
      "INSTRUCTOR",
      TEST_META
    );
    expect(updated.role).toBe("INSTRUCTOR");
  });

  it("rejects an unknown role and a missing user", async () => {
    const { db, admin, student } = await seededDb();
    await expect(
      changeUserRole(
        db.asAdminDb(),
        { id: admin.id, role: admin.role },
        student.id,
        "SUPERUSER",
        TEST_META
      )
    ).rejects.toThrow("Unknown role");
    await expect(
      changeUserRole(
        db.asAdminDb(),
        { id: admin.id, role: admin.role },
        "no-such-user",
        "INSTRUCTOR",
        TEST_META
      )
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe("admin sessions", () => {
  it("lists active sessions with the user's email, and revoke works", async () => {
    const { db, admin, student } = await seededDb();
    const sessions = await listAdminSessions(db.asAdminDb());
    expect(sessions).toHaveLength(3);
    const studentSession = sessions.find(
      (session) => session.userId === student.id
    );
    expect(studentSession?.email).toBe("student@example.com");

    const result = await revokeAdminSession(
      db.asAdminDb(),
      { id: admin.id, role: admin.role },
      studentSession!.id,
      TEST_META
    );
    expect(result.ok).toBe(true);
    const remaining = await listAdminSessions(db.asAdminDb());
    expect(remaining).toHaveLength(2);
    const revokeEvents = db.auditEvents.filter(
      (event) => event.type === "admin_session_revoke"
    );
    expect(revokeEvents).toHaveLength(1);

    await expect(
      revokeAdminSession(
        db.asAdminDb(),
        { id: admin.id, role: admin.role },
        studentSession!.id,
        TEST_META
      )
    ).rejects.toMatchObject({ status: 404 });
  });

  it("a non-admin cannot revoke a session", async () => {
    const { db, student } = await seededDb();
    const sessions = await listAdminSessions(db.asAdminDb());
    await expect(
      revokeAdminSession(
        db.asAdminDb(),
        { id: student.id, role: student.role },
        sessions[0].id,
        TEST_META
      )
    ).rejects.toMatchObject({ status: 403 });
  });
});

describe("admin overview and security events", () => {
  it("counts users by role, sessions, and failed logins in the last 24h", async () => {
    const { db } = await seededDb();
    await expect(
      loginUser(
        db.asAuthDb(),
        { email: "student@example.com", password: "wrong-password-1" },
        TEST_META
      )
    ).rejects.toThrow();
    const overview = await getAdminOverview(db.asAdminDb());
    expect(overview.totalUsers).toBe(3);
    expect(overview.usersByRole).toEqual({
      ADMIN: 1,
      INSTRUCTOR: 1,
      STUDENT: 1,
    });
    expect(overview.activeSessions).toBe(3);
    expect(overview.failedLoginsLast24h).toBe(1);
    expect(overview.securityAlertsLast24h).toBe(1);
  });

  it("security events contain only security types or warning/critical rows", async () => {
    const { db } = await seededDb();
    await expect(
      loginUser(
        db.asAuthDb(),
        { email: "student@example.com", password: "wrong-password-1" },
        TEST_META
      )
    ).rejects.toThrow();
    await logAudit(db.asAuthDb(), {
      userId: "user-9",
      type: "csrf_failure",
      outcome: "failure",
      severity: "warning",
    });
    const events = await getSecurityEvents(db.asAdminDb(), {});
    const types = events.events.map((event) => event.type);
    expect(types).toContain("csrf_failure");
    expect(types).toContain("login");
    expect(types).not.toContain("register");
    const filtered = await getSecurityEvents(db.asAdminDb(), {
      type: "csrf_failure",
    });
    expect(filtered.total).toBe(1);
  });

  it("health reports the database as reachable and backups as not configured", async () => {
    const { db } = await seededDb();
    const health = await getAdminHealth(db.asAdminDb());
    expect(health.database.status).toBe("reachable");
    expect(health.backups.status).toBe("not configured");
    expect(health.execution.status).toBe("not configured");
  });
});

describe("content change log (Phase 3 stub)", () => {
  it("writes a ContentChange row and lists it back", async () => {
    const { db, instructor } = await seededDb();
    await logContentChange(db.asAdminDb(), {
      userId: instructor.id,
      entityType: "Lesson",
      entityId: "lesson-1",
      action: "update",
      changes: { title: "New title" },
    });
    expect(db.contentChanges).toHaveLength(1);
    expect(db.contentChanges[0].entityType).toBe("Lesson");
    expect(db.contentChanges[0].action).toBe("update");
  });

  it("strips secret-looking keys from content changes too", async () => {
    const { db, instructor } = await seededDb();
    await logContentChange(db.asAdminDb(), {
      userId: instructor.id,
      entityType: "Lesson",
      entityId: "lesson-2",
      action: "create",
      changes: { title: "Safe", token: "should-not-be-stored" },
    });
    const stored = db.contentChanges[0].changes as Record<string, unknown>;
    expect(JSON.stringify(stored)).not.toContain("should-not-be-stored");
    expect(stored.title).toBe("Safe");
  });
});
