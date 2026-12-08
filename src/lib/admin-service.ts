import type { User } from "@prisma/client";
import {
  ADMIN_OP_TYPES,
  logAudit,
  queryAudit,
  SECURITY_EVENT_TYPES,
  type AuditFilters,
  type AuditQueryResult,
} from "./audit";
import { toSafeUser, type PublicUser } from "./auth-service";
import type { AdminDb } from "./db";
import type { RequestMeta } from "./http";
import {
  ForbiddenError,
  isValidRole,
  requireRole,
  type Role,
} from "./rbac";
import { AuthError } from "./session";
import { ValidationError, requireString } from "./validate";

/**
 * Admin-only business logic. Every function here assumes the caller has
 * already been checked as ADMIN by the route handler (or checks the
 * actor itself, for the functions that take an actor). Nothing in this
 * file ever returns passwordHash or mfaSecret — users leave as safe
 * public shapes only.
 */

export interface AdminOverview {
  usersByRole: Record<string, number>;
  totalUsers: number;
  activeSessions: number;
  failedLoginsLast24h: number;
  securityAlertsLast24h: number;
  recentAdminOps: {
    id: string;
    type: string;
    outcome: string;
    userId: string | null;
    severity: string;
    createdAt: Date;
  }[];
}

interface StoredUser {
  id: string;
  email: string;
  role: string;
  emailVerified: boolean;
  mfaEnabled: boolean;
  createdAt: Date;
}

interface StoredSession {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  ip: string;
  userAgent: string;
  createdAt: Date;
}

function sessionIsUsable(session: StoredSession): boolean {
  if (session.revokedAt !== null) {
    return false;
  }
  return session.expiresAt.getTime() > Date.now();
}

const LAST_24H_MS = 24 * 60 * 60 * 1000;

export async function getAdminOverview(db: AdminDb): Promise<AdminOverview> {
  const users = (await db.user.findMany({
    orderBy: { createdAt: "desc" },
  })) as unknown as StoredUser[];
  const usersByRole: Record<string, number> = {};
  for (const user of users) {
    usersByRole[user.role] = (usersByRole[user.role] ?? 0) + 1;
  }
  const sessions = (await db.session.findMany({})) as unknown as StoredSession[];
  const activeSessions = sessions.filter(sessionIsUsable).length;

  const dayAgo = new Date(Date.now() - LAST_24H_MS);
  const recent = await queryAudit(db, {
    from: dayAgo,
    page: 1,
    pageSize: 500,
  });
  const failedLoginsLast24h = recent.events.filter(
    (event) => event.type === "login" && event.outcome === "failure"
  ).length;
  const securityAlertsLast24h = recent.events.filter(
    (event) => event.severity === "warning" || event.severity === "critical"
  ).length;

  const ops = await queryAudit(db, { page: 1, pageSize: 500 });
  const recentAdminOps = ops.events
    .filter((event) =>
      (ADMIN_OP_TYPES as readonly string[]).includes(event.type)
    )
    .slice(0, 10)
    .map((event) => ({
      id: event.id,
      type: event.type,
      outcome: event.outcome,
      userId: event.userId,
      severity: event.severity,
      createdAt: event.createdAt,
    }));

  return {
    usersByRole,
    totalUsers: users.length,
    activeSessions,
    failedLoginsLast24h,
    securityAlertsLast24h,
    recentAdminOps,
  };
}

export interface UserListFilters {
  role?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface UserListResult {
  users: PublicUser[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function listAdminUsers(
  db: AdminDb,
  filters: UserListFilters = {}
): Promise<UserListResult> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25));
  const all = (await db.user.findMany({
    orderBy: { createdAt: "desc" },
  })) as unknown as StoredUser[];
  const needle = filters.search?.trim().toLowerCase();
  const matched = all.filter((user) => {
    if (filters.role && user.role !== filters.role) {
      return false;
    }
    if (needle && !user.email.toLowerCase().includes(needle)) {
      return false;
    }
    return true;
  });
  const total = matched.length;
  const start = (page - 1) * pageSize;
  return {
    users: matched
      .slice(start, start + pageSize)
      .map((user) => toSafeUser(user as unknown as User)),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function changeUserRole(
  db: AdminDb,
  actor: { id: string; role: string },
  targetUserId: string,
  newRoleInput: unknown,
  meta: RequestMeta
): Promise<PublicUser> {
  requireRole(actor, "ADMIN");
  const newRole = requireString(newRoleInput, "role", { maxLength: 20 });
  if (!isValidRole(newRole)) {
    throw new ValidationError([`Unknown role: ${newRole}.`]);
  }
  const target = (await db.user.findUnique({
    where: { id: targetUserId },
  })) as unknown as StoredUser | null;
  if (!target) {
    throw new AuthError(404, "That user was not found.");
  }
  if (target.id === actor.id && newRole !== "ADMIN") {
    // An admin must not lock themselves out of the admin area.
    throw new ForbiddenError("You cannot remove your own admin role.");
  }
  if (target.role === "ADMIN" && newRole !== "ADMIN") {
    const all = (await db.user.findMany({})) as unknown as StoredUser[];
    const adminCount = all.filter((user) => user.role === "ADMIN").length;
    if (adminCount <= 1) {
      // The last admin keeps the platform manageable.
      throw new ForbiddenError(
        "That is the last admin account. Give another user the admin role first."
      );
    }
  }
  const updated = (await db.user.update({
    where: { id: target.id },
    data: { role: newRole as Role },
  })) as unknown as StoredUser;
  await logAudit(db, {
    userId: actor.id,
    type: "role_change",
    outcome: "success",
    resourceId: target.id,
    ip: meta.ip,
    userAgent: meta.userAgent,
    metadata: { previousRole: target.role, newRole },
  });
  return toSafeUser(updated as unknown as User);
}

export interface AdminSessionRow {
  id: string;
  userId: string;
  email: string | null;
  ip: string;
  userAgent: string;
  createdAt: Date;
  expiresAt: Date;
}

export async function listAdminSessions(
  db: AdminDb
): Promise<AdminSessionRow[]> {
  const sessions = (await db.session.findMany({
    orderBy: { createdAt: "desc" },
  })) as unknown as StoredSession[];
  const rows: AdminSessionRow[] = [];
  for (const session of sessions.filter(sessionIsUsable)) {
    const user = (await db.user.findUnique({
      where: { id: session.userId },
    })) as unknown as StoredUser | null;
    rows.push({
      id: session.id,
      userId: session.userId,
      email: user?.email ?? null,
      ip: session.ip,
      userAgent: session.userAgent,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
    });
  }
  return rows;
}

export async function revokeAdminSession(
  db: AdminDb,
  actor: { id: string; role: string },
  sessionId: string,
  meta: RequestMeta
): Promise<{ ok: true }> {
  requireRole(actor, "ADMIN");
  const session = (await db.session.findUnique({
    where: { id: sessionId },
  })) as unknown as StoredSession | null;
  if (!session || session.revokedAt !== null) {
    throw new AuthError(404, "That session was not found.");
  }
  await db.session.update({
    where: { id: session.id },
    data: { revokedAt: new Date() },
  });
  await logAudit(db, {
    userId: actor.id,
    type: "admin_session_revoke",
    outcome: "success",
    resourceId: session.id,
    ip: meta.ip,
    userAgent: meta.userAgent,
    metadata: { sessionUserId: session.userId },
  });
  return { ok: true };
}

// Same filters as the audit query; security events are the subset
// that is a security type or a warning/critical severity.
export type SecurityEventFilters = AuditFilters;

export async function getSecurityEvents(
  db: AdminDb,
  filters: SecurityEventFilters = {}
): Promise<
  AuditQueryResult<{
    id: string;
    userId: string | null;
    type: string;
    outcome: string;
    resourceId: string | null;
    ip: string | null;
    userAgent: string | null;
    severity: string;
    metadata: unknown;
    createdAt: Date;
  }>
> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25));
  const all = await queryAudit(db, { page: 1, pageSize: 500 });
  const securityTypes = SECURITY_EVENT_TYPES as readonly string[];
  const matched = all.events.filter((event) => {
    const isSecurity =
      securityTypes.includes(event.type) ||
      event.severity === "warning" ||
      event.severity === "critical";
    if (!isSecurity) {
      return false;
    }
    if (filters.from && event.createdAt.getTime() < filters.from.getTime()) {
      return false;
    }
    if (filters.to && event.createdAt.getTime() > filters.to.getTime()) {
      return false;
    }
    if (filters.type && event.type !== filters.type) {
      return false;
    }
    if (filters.severity && event.severity !== filters.severity) {
      return false;
    }
    if (filters.userId && event.userId !== filters.userId) {
      return false;
    }
    if (filters.outcome && event.outcome !== filters.outcome) {
      return false;
    }
    return true;
  });
  const total = matched.length;
  const start = (page - 1) * pageSize;
  return {
    events: matched.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export interface HealthStatus {
  database: { status: "reachable" | "unreachable"; detail: string };
  backups: { status: "not configured"; detail: string };
  execution: { status: "not configured"; detail: string };
  checkedAt: string;
}

/**
 * Honest dependency status. Backups are reported as "not configured"
 * until Neon backups actually exist for this project — a status is
 * never invented.
 */
export async function getAdminHealth(db: AdminDb): Promise<HealthStatus> {
  let database: HealthStatus["database"];
  try {
    await db.user.findMany({ take: 1 });
    database = { status: "reachable", detail: "Database answered a query." };
  } catch {
    database = {
      status: "unreachable",
      detail: "Database did not answer a query.",
    };
  }
  return {
    database,
    backups: {
      status: "not configured",
      detail:
        "No backup schedule is configured for this project yet. Backups are provided by Neon once the database is created there.",
    },
    execution: {
      status: "not configured",
      detail:
        "No code execution service yet. It arrives with Phase 4 and is labelled demo-grade.",
    },
    checkedAt: new Date().toISOString(),
  };
}
