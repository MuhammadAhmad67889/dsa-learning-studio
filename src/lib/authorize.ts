import type { User } from "@prisma/client";
import { logAudit } from "./audit";
import type { AuthDb } from "./db";
import { ForbiddenError, requireOwnOrRole, requireRole, type Role } from "./rbac";
import { authDb } from "./session-store";
import { requireAuth } from "./session";

/**
 * The one helper route handlers use to get the signed-in user and check
 * their role in a single step. Throws AuthError(401) with no session and
 * ForbiddenError(403) for the wrong role. A signed-in user who reaches
 * for a role they do not hold is logged as a forbidden attempt — that is
 * the privilege-escalation signal the admin dashboard watches for.
 */

export async function getAuthorizedUserWithDb(
  db: AuthDb,
  cookieHeader: string | null,
  ...roles: Role[]
): Promise<{ session: { id: string }; user: User }> {
  const found = await requireAuth(db, cookieHeader);
  if (roles.length > 0) {
    requireRole(found.user, ...roles);
  }
  return found;
}

export async function getAuthorizedUser(
  request: Request,
  ...roles: Role[]
): Promise<{ session: { id: string }; user: User }> {
  const cookieHeader = request.headers.get("cookie");
  try {
    return await getAuthorizedUserWithDb(authDb, cookieHeader, ...roles);
  } catch (error) {
    // Only a signed-in user hitting a role wall is an escalation signal;
    // a guest with no session is just unauthenticated, not suspicious.
    if (error instanceof ForbiddenError) {
      const found = await requireAuth(authDb, cookieHeader).catch(
        () => null
      );
      if (found) {
        await logAudit(authDb, {
          userId: found.user.id,
          type: "forbidden_attempt",
          outcome: "failure",
          severity: "warning",
          metadata: {
            requiredRoles: roles.join(","),
            path: new URL(request.url).pathname,
          },
        });
      }
    }
    throw error;
  }
}

/** Shorthand for the admin routes: the caller must be an ADMIN. */
export async function getAuthorizedAdmin(
  request: Request
): Promise<{ session: { id: string }; user: User }> {
  return getAuthorizedUser(request, "ADMIN");
}

/**
 * For routes that address one user's resource by id: allowed when the id
 * is the caller's own, or when the caller holds one of the given roles
 * (for example ADMIN reading another user's sessions).
 */
export async function getAuthorizedUserForOwnerWithDb(
  db: AuthDb,
  cookieHeader: string | null,
  ownerId: string,
  ...roles: Role[]
): Promise<{ session: { id: string }; user: User }> {
  const found = await requireAuth(db, cookieHeader);
  requireOwnOrRole(found.user, ownerId, ...roles);
  return found;
}

export async function getAuthorizedUserForOwner(
  request: Request,
  ownerId: string,
  ...roles: Role[]
): Promise<{ session: { id: string }; user: User }> {
  return getAuthorizedUserForOwnerWithDb(
    authDb,
    request.headers.get("cookie"),
    ownerId,
    ...roles
  );
}
