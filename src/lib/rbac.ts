import { AuthError } from "./session";

/**
 * Server-side role-based access control.
 *
 * Role × permission matrix (the only place permissions are defined):
 *
 * | permission                 | GUEST | STUDENT | INSTRUCTOR | ADMIN |
 * |----------------------------|-------|---------|------------|-------|
 * | lessons.read               | yes   | yes     | yes        | yes   |
 * | lessons.manage             | no    | no      | yes        | yes   |
 * | quizzes.manage             | no    | no      | yes        | yes   |
 * | content.manage             | no    | no      | yes        | yes   |
 * | submissions.read.own       | no    | yes     | yes        | yes   |
 * | submissions.read.permitted | no    | no      | yes        | yes   |
 * | users.manage               | no    | no      | no         | yes   |
 * | roles.manage               | no    | no      | no         | yes   |
 * | audit.read                 | no    | no      | no         | yes   |
 * | admin.dashboard            | no    | no      | no         | yes   |
 * | settings.manage            | no    | no      | no         | yes   |
 * | code.execute.server        | no    | no      | no         | yes   |
 *
 * Roles also form a hierarchy (ADMIN > INSTRUCTOR > STUDENT > GUEST) for
 * the few checks that are about seniority rather than one permission.
 *
 * Enforcement lives here and in route handlers / server functions only.
 * Anything the frontend checks about roles is for showing or hiding UI —
 * it never decides whether a request is allowed.
 */

export type Role = "GUEST" | "STUDENT" | "INSTRUCTOR" | "ADMIN";

export const ROLES: readonly Role[] = [
  "GUEST",
  "STUDENT",
  "INSTRUCTOR",
  "ADMIN",
];

/** Higher number means a more powerful role. */
export const ROLE_RANK: Record<Role, number> = {
  GUEST: 0,
  STUDENT: 1,
  INSTRUCTOR: 2,
  ADMIN: 3,
};

export const PERMISSIONS = {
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
  // The server runner is not isolated yet (no network block, no hard
  // memory cap), so only admins may run code on the server. Everyone
  // else runs the JavaScript sample tests in their own browser.
  "code.execute.server": ["ADMIN"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function isValidRole(value: unknown): value is Role {
  return (
    typeof value === "string" && (ROLES as readonly string[]).includes(value)
  );
}

export interface RoleHolder {
  id: string;
  role: string;
}

/** Thrown when a signed-in user lacks the role or permission required. */
export class ForbiddenError extends AuthError {
  constructor(message = "You do not have permission to do that.") {
    super(403, message);
    this.name = "ForbiddenError";
  }
}

export function hasRole(
  user: RoleHolder | null | undefined,
  ...roles: Role[]
): boolean {
  if (!user) {
    return false;
  }
  return roles.includes(user.role as Role);
}

/** True when the user's role is at least as powerful as the given role. */
export function hasMinimumRole(
  user: RoleHolder | null | undefined,
  minimum: Role
): boolean {
  if (!user || !isValidRole(user.role)) {
    return false;
  }
  return ROLE_RANK[user.role as Role] >= ROLE_RANK[minimum];
}

/**
 * Throws AuthError(401) for a guest and ForbiddenError(403) when the
 * signed-in user does not hold one of the given roles.
 */
export function requireRole(
  user: RoleHolder | null | undefined,
  ...roles: Role[]
): RoleHolder {
  if (!user) {
    throw new AuthError(401, "You need to sign in to do that.");
  }
  if (!hasRole(user, ...roles)) {
    throw new ForbiddenError();
  }
  return user;
}

export function can(
  user: RoleHolder | null | undefined,
  permission: Permission
): boolean {
  if (!user) {
    // A guest has no user row; only permissions that list GUEST apply.
    return (PERMISSIONS[permission] as readonly string[]).includes("GUEST");
  }
  return (PERMISSIONS[permission] as readonly string[]).includes(user.role);
}

export function requirePermission(
  user: RoleHolder | null | undefined,
  permission: Permission
): RoleHolder {
  if (!user) {
    throw new AuthError(401, "You need to sign in to do that.");
  }
  if (!can(user, permission)) {
    throw new ForbiddenError();
  }
  return user;
}

/**
 * Ownership check: allowed when the resource belongs to the caller, or
 * when the caller holds one of the given roles (for example ADMIN).
 * Throws AuthError(401) for a guest, ForbiddenError(403) otherwise.
 */
export function requireOwnOrRole(
  user: RoleHolder | null | undefined,
  ownerId: string,
  ...roles: Role[]
): RoleHolder {
  if (!user) {
    throw new AuthError(401, "You need to sign in to do that.");
  }
  if (user.id === ownerId) {
    return user;
  }
  if (hasRole(user, ...roles)) {
    return user;
  }
  throw new ForbiddenError("That belongs to another account.");
}
