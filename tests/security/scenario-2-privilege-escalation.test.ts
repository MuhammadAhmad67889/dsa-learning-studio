// Scenario 2 — students cannot grant themselves admin privileges.
// Covers the second required verification scenario: the role-change
// service refuses non-admin actors, a forged `role` field in a request
// body is rejected by the route allow-list, and registering always
// creates a STUDENT no matter what the body claims.

import { describe, expect, it } from "vitest";
import { changeUserRole } from "../../src/lib/admin-service";
import { getAuthorizedUserWithDb } from "../../src/lib/authorize";
import { registerUser } from "../../src/lib/auth-service";
import { readJsonBody } from "../../src/lib/http";
import { FakeDb, TEST_META } from "../fake-db";
import { makeAdmin, PASSWORD, twoStudents } from "./helpers";

describe("Scenario 2 — students cannot grant themselves admin privileges", () => {
  it("a student calling the role-change service directly gets 403 and the role is unchanged", async () => {
    const { db, idA, idB } = await twoStudents();
    await expect(
      changeUserRole(
        db.asAdminDb(),
        { id: idA, role: "STUDENT" },
        idB,
        "ADMIN",
        TEST_META
      )
    ).rejects.toMatchObject({ status: 403 });
    const target = await db.user.findUnique({ where: { id: idB } });
    expect(target?.role).toBe("STUDENT");
    const self = await db.user.findUnique({ where: { id: idA } });
    expect(self?.role).toBe("STUDENT");
  });

  it("a student cannot reach the admin role route: the authorize helper refuses before the service runs", async () => {
    const { db, cookieA } = await twoStudents();
    await expect(
      getAuthorizedUserWithDb(db.asAuthDb(), cookieA, "ADMIN")
    ).rejects.toMatchObject({ status: 403 });
  });

  it("a forged `role` field in a register request is rejected by the body allow-list", async () => {
    const body = JSON.stringify({
      email: "forged@example.com",
      password: PASSWORD,
      role: "ADMIN",
    });
    const request = new Request("http://localhost:3000/api/auth/register", {
      method: "POST",
      body,
    });
    await expect(readJsonBody(request, ["email", "password"])).rejects.toMatchObject({
      name: "ValidationError",
    });
  });

  it("register always creates a STUDENT, even when the caller asks for ADMIN", async () => {
    const db = new FakeDb();
    const { user } = await registerUser(
      db.asAuthDb(),
      // registerUser only accepts email + password: there is no role
      // parameter at all, so a forged role has nowhere to go.
      { email: "new@example.com", password: PASSWORD },
      TEST_META
    );
    expect(user.role).toBe("STUDENT");
    const stored = await db.user.findUnique({ where: { id: user.id } });
    expect(stored?.role).toBe("STUDENT");
  });

  it("a forged `role` field in a profile-style update is rejected the same way", async () => {
    // There is no profile-update endpoint that accepts a role: the
    // only route that writes roles is the admin role route, whose body
    // allow-list is exactly ["role"] and whose handler requires ADMIN
    // before the body is even read. The allow-list check below is the
    // same one the register and role routes use.
    const body = JSON.stringify({ email: "a@example.com", role: "ADMIN" });
    const request = new Request("http://localhost:3000/api/auth/me", {
      method: "PATCH",
      body,
    });
    await expect(readJsonBody(request, ["email"])).rejects.toMatchObject({
      name: "ValidationError",
    });
  });

  it("an admin CAN change a role, and the change is audited (positive control)", async () => {
    const { db, idA, idB, cookieA } = await twoStudents();
    await makeAdmin(db, idA);
    const admin = await getAuthorizedUserWithDb(db.asAuthDb(), cookieA, "ADMIN");
    const updated = await changeUserRole(
      db.asAdminDb(),
      admin.user,
      idB,
      "INSTRUCTOR",
      TEST_META
    );
    expect(updated.role).toBe("INSTRUCTOR");
    const stored = await db.user.findUnique({ where: { id: idB } });
    expect(stored?.role).toBe("INSTRUCTOR");
    const audit = db.auditEvents.find((event) => event.type === "role_change");
    expect(audit?.outcome).toBe("success");
    expect(audit?.userId).toBe(idA);
  });

  it("an admin cannot demote themselves, so the last admin cannot lock the platform out", async () => {
    const { db, idA, cookieA } = await twoStudents();
    await makeAdmin(db, idA);
    const admin = await getAuthorizedUserWithDb(db.asAuthDb(), cookieA, "ADMIN");
    await expect(
      changeUserRole(db.asAdminDb(), admin.user, idA, "STUDENT", TEST_META)
    ).rejects.toMatchObject({ status: 403 });
    const stored = await db.user.findUnique({ where: { id: idA } });
    expect(stored?.role).toBe("ADMIN");
  });
});
