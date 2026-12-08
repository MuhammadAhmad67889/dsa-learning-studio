import type { Prisma } from "@prisma/client";
import { sanitizeAuditMetadata } from "./audit";
import type { ContentDb } from "./db";

/**
 * Content-change log: who changed which piece of content, and what
 * changed. Phase 3 (lessons, quizzes) calls this whenever an instructor
 * or admin edits content; the admin dashboard can then show the history.
 * Content changes only — role changes go through the audit log instead.
 */

export const CONTENT_ACTIONS = ["create", "update", "delete"] as const;
export type ContentAction = (typeof CONTENT_ACTIONS)[number];

export interface ContentChangeInput {
  userId: string;
  entityType: string;
  entityId: string;
  action: ContentAction;
  changes: Record<string, unknown>;
}

export async function logContentChange(
  db: ContentDb,
  input: ContentChangeInput
): Promise<void> {
  // Content edits are never secret-bearing, but the same stripping as
  // the audit log applies so a stray credential can never land here.
  const changes = sanitizeAuditMetadata(input.changes);
  await db.contentChange.create({
    data: {
      userId: input.userId,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      changes: changes as Prisma.InputJsonValue,
    },
  });
}

export async function listContentChanges(
  db: ContentDb,
  filters: { entityType?: string; entityId?: string; userId?: string }
): Promise<
  {
    id: string;
    userId: string;
    entityType: string;
    entityId: string;
    action: string;
    changes: unknown;
    createdAt: Date;
  }[]
> {
  const all = (await db.contentChange.findMany({
    orderBy: { createdAt: "desc" },
  })) as unknown as {
    id: string;
    userId: string;
    entityType: string;
    entityId: string;
    action: string;
    changes: unknown;
    createdAt: Date;
  }[];
  return all.filter((row) => {
    if (filters.entityType && row.entityType !== filters.entityType) {
      return false;
    }
    if (filters.entityId && row.entityId !== filters.entityId) {
      return false;
    }
    if (filters.userId && row.userId !== filters.userId) {
      return false;
    }
    return true;
  });
}
