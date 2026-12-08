import type { Prisma } from "@prisma/client";
import type { AuditDb } from "./db";

/**
 * Audit log: a record of security-relevant events. Passwords, tokens,
 * secrets and codes are never written here — only the fact that an event
 * happened, who it was for, and whether it succeeded.
 */

export const AUDIT_EVENT_TYPES = [
  "register",
  "login",
  "logout",
  "password_reset_request",
  "password_reset_complete",
  "email_verify",
  "mfa_setup",
  "mfa_confirm",
  "mfa_disable",
  "recovery_code_use",
  "recovery_codes_regenerated",
  "session_revoke",
  // Phase 2: role and admin activity.
  "role_change",
  "admin_action",
  "admin_session_revoke",
  // Phase 2: content, submissions and quizzes (written by later phases).
  "content_create",
  "content_update",
  "content_delete",
  "submission_create",
  "submission_review",
  "quiz_create",
  "quiz_update",
  "quiz_attempt",
  // Phase 3: lesson progress and bookmarks.
  "lesson_complete",
  "lesson_uncomplete",
  "bookmark_add",
  "bookmark_remove",
  // Phase 2: security monitoring.
  "rate_limit_hit",
  "csrf_failure",
  "forbidden_attempt",
  "security_alert",
] as const;

export type AuditEventType = (typeof AUDIT_EVENT_TYPES)[number];

export type AuditOutcome = "success" | "failure";

export type AuditSeverity = "info" | "warning" | "critical";

/**
 * Event types that count as security events on the admin dashboard:
 * failed logins, blocked requests, and denied privilege attempts.
 */
export const SECURITY_EVENT_TYPES: readonly AuditEventType[] = [
  "login",
  "rate_limit_hit",
  "csrf_failure",
  "forbidden_attempt",
  "security_alert",
];

/** Admin operations shown in the dashboard's "recent admin ops" section. */
export const ADMIN_OP_TYPES: readonly AuditEventType[] = [
  "role_change",
  "admin_action",
  "admin_session_revoke",
];

/**
 * Keys that must never reach the audit log. A key is stripped when it
 * matches one of these exactly, or when its name contains "password",
 * "secret", or "token" — so passwordHash, mfaSecret and sessionToken are
 * caught too. Plain flags such as { mfa: true } are not secrets and stay.
 */
const SECRET_METADATA_KEYS = new Set([
  "password",
  "code",
  "otp",
  "pin",
  "authorization",
  "recoverycode",
  "privatekey",
  "apikey",
  "api_key",
]);

function isSecretKey(key: string): boolean {
  const lowered = key.toLowerCase();
  if (SECRET_METADATA_KEYS.has(lowered)) {
    return true;
  }
  return (
    lowered.includes("password") ||
    lowered.includes("secret") ||
    lowered.includes("token")
  );
}

/**
 * Removes secret-looking keys from audit metadata, at any depth. The
 * audit log records that something happened — never the credential that
 * was used to do it.
 */
export function sanitizeAuditMetadata(
  metadata: Record<string, unknown>
): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (isSecretKey(key)) {
      continue;
    }
    if (
      typeof value === "object" &&
      value !== null &&
      !Array.isArray(value)
    ) {
      cleaned[key] = sanitizeAuditMetadata(value as Record<string, unknown>);
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export interface AuditInput {
  userId?: string | null;
  type: AuditEventType;
  outcome: AuditOutcome;
  resourceId?: string;
  ip?: string;
  userAgent?: string;
  severity?: AuditSeverity;
  metadata?: Record<string, unknown>;
}

/**
 * Writes one audit row. A failed audit write never breaks the request it
 * describes — the request already happened, and losing the log is better
 * than failing a legitimate login over it.
 */
export async function logAudit(db: AuditDb, event: AuditInput): Promise<void> {
  try {
    await db.auditEvent.create({
      data: {
        userId: event.userId ?? null,
        type: event.type,
        outcome: event.outcome,
        resourceId: event.resourceId ?? null,
        ip: event.ip ?? null,
        userAgent: event.userAgent ?? null,
        severity: event.severity ?? "info",
        metadata:
          event.metadata !== undefined
            ? (sanitizeAuditMetadata(
                event.metadata
              ) as Prisma.InputJsonValue)
            : undefined,
      },
    });
  } catch {
    // Audit is best-effort by design; see the comment above.
  }
}

export interface AuditFilters {
  from?: Date;
  to?: Date;
  type?: string;
  severity?: string;
  userId?: string;
  outcome?: string;
  page?: number;
  pageSize?: number;
}

export interface AuditQueryResult<T> {
  events: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface StoredAuditEvent {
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
}

function eventMatchesFilters(
  event: StoredAuditEvent,
  filters: AuditFilters
): boolean {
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
}

/**
 * Reads audit rows with filters, newest first, paginated. The filtering
 * runs in plain code over one newest-first read, so the same function
 * works against the real database and the in-memory fake used by tests.
 * Audit rows are append-only: there is deliberately no update or delete
 * function for them anywhere in the codebase.
 */
export async function queryAudit(
  db: AuditDb,
  filters: AuditFilters = {}
): Promise<AuditQueryResult<StoredAuditEvent>> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(500, Math.max(1, filters.pageSize ?? 25));
  const all = (await db.auditEvent.findMany({
    orderBy: { createdAt: "desc" },
  })) as unknown as StoredAuditEvent[];
  const matched = all.filter((event) => eventMatchesFilters(event, filters));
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
