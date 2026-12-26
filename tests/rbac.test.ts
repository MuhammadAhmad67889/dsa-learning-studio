import { describe, expect, it } from "vitest";
import { AuthError } from "../src/lib/session";
import {
  ForbiddenError,
  can,
  hasMinimumRole,
  hasRole,
  requireOwnOrRole,
  requirePermission,
  requireRole,
  type Permission,
  type Role,
} from "../src/lib/rbac";

const ALL_ROLES: Role[] = ["GUEST", "STUDENT", "INSTRUCTOR", "ADMIN"];

/** The expected matrix, mirroring the table in rbac.ts. */
const EXPECTED: Record<Permission, Role[]> = {
  "lessons.read": ["GUEST", "STUDENT", "INSTRUCTOR", "ADMIN"],
  "lessons.manage": ["INSTRUCTOR", "ADMIN"],
  "quizzes.manage": ["INSTRUCTOR", "ADMIN"],
  "content.manage": ["INSTRUCTOR", "ADMIN"],
  "submissions.read.own": ["STUDENT", "INSTRUCTOR", "ADMIN"],
  "submissions.read.permitted": ["INSTRUCTOR", "ADMIN"],
  "users.manage": ["ADMIN"],
  "roles.manage": ["ADMIN"],
  "audit.read": ["ADMIN"],
  "admin.dashboard": ["ADMIN"],
  "settings.manage": ["ADMIN"],
  "code.execute.server": ["ADMIN"],
};

function userFor(role: Role) {
  return { id: `user-${role}`, role };
}

describe("permission matrix: every permission × every role", () => {
  for (const [permission, allowed] of Object.entries(EXPECTED) as [
    Permission,
    Role[],
  ][]) {
    for (const role of ALL_ROLES) {
      it(`${permission} — ${role} is ${allowed.includes(role) ? "allowed" : "denied"}`, () => {
        expect(can(userFor(role), permission)).toBe(allowed.includes(role));
      });
    }
  }

  it("a guest (no user) may only read public lessons", () => {
    expect(can(null, "lessons.read")).toBe(true);
    expect(can(null, "submissions.read.own")).toBe(false);
    expect(can(null, "admin.dashboard")).toBe(false);
    expect(can(null, "code.execute.server")).toBe(false);
    expect(can(undefined, "lessons.read")).toBe(true);
  });
});

describe("hasRole and hasMinimumRole", () => {
  it("matches only the listed roles", () => {
    expect(hasRole(userFor("STUDENT"), "STUDENT", "ADMIN")).toBe(true);
    expect(hasRole(userFor("STUDENT"), "ADMIN")).toBe(false);
    expect(hasRole(null, "ADMIN")).toBe(false);
  });

  it("respects the hierarchy ADMIN > INSTRUCTOR > STUDENT > GUEST", () => {
    expect(hasMinimumRole(userFor("ADMIN"), "STUDENT")).toBe(true);
    expect(hasMinimumRole(userFor("INSTRUCTOR"), "INSTRUCTOR")).toBe(true);
    expect(hasMinimumRole(userFor("STUDENT"), "INSTRUCTOR")).toBe(false);
    expect(hasMinimumRole(userFor("GUEST"), "GUEST")).toBe(true);
    expect(hasMinimumRole(null, "GUEST")).toBe(false);
  });
});

describe("requireRole and requirePermission", () => {
  it("throws 401 for a guest", () => {
    expect(() => requireRole(null, "ADMIN")).toThrow(AuthError);
    expect(() => requireRole(null, "ADMIN")).toThrow(
      expect.objectContaining({ status: 401 })
    );
    expect(() => requirePermission(null, "admin.dashboard")).toThrow(
      expect.objectContaining({ status: 401 })
    );
  });

  it("throws 403 for the wrong role", () => {
    expect(() => requireRole(userFor("STUDENT"), "ADMIN")).toThrow(
      ForbiddenError
    );
    expect(() => requireRole(userFor("STUDENT"), "ADMIN")).toThrow(
      expect.objectContaining({ status: 403 })
    );
    expect(() =>
      requirePermission(userFor("INSTRUCTOR"), "roles.manage")
    ).toThrow(expect.objectContaining({ status: 403 }));
  });

  it("returns the user when the role or permission fits", () => {
    expect(requireRole(userFor("ADMIN"), "ADMIN")).toEqual(userFor("ADMIN"));
    expect(
      requirePermission(userFor("INSTRUCTOR"), "lessons.manage")
    ).toEqual(userFor("INSTRUCTOR"));
  });
});

describe("requireOwnOrRole", () => {
  it("allows the owner", () => {
    const owner = { id: "owner-1", role: "STUDENT" };
    expect(requireOwnOrRole(owner, "owner-1", "ADMIN")).toEqual(owner);
  });

  it("allows an admin acting on another user's resource", () => {
    const admin = { id: "admin-1", role: "ADMIN" };
    expect(requireOwnOrRole(admin, "someone-else", "ADMIN")).toEqual(admin);
  });

  it("denies another student", () => {
    const other = { id: "student-2", role: "STUDENT" };
    expect(() => requireOwnOrRole(other, "student-1", "ADMIN")).toThrow(
      expect.objectContaining({ status: 403 })
    );
  });

  it("throws 401 for a guest", () => {
    expect(() => requireOwnOrRole(null, "student-1", "ADMIN")).toThrow(
      expect.objectContaining({ status: 401 })
    );
  });
});
