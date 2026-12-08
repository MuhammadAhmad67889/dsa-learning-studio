import { logAudit } from "./audit";
import type { LessonsDb } from "./db";
import { NotFoundError } from "./lessons";
import { requireOwnOrRole, type RoleHolder } from "./rbac";

/**
 * Bookmarks: a user saves lessons to come back to. Ownership is
 * enforced the same way as progress — the caller can only touch their
 * own bookmarks, unless they are an ADMIN acting for another account.
 */

export interface BookmarkEntry {
  lessonId: string;
  lessonSlug: string;
  lessonTitle: string;
  lessonDescription: string;
  moduleSlug: string;
  moduleTitle: string;
  createdAt: Date;
}

interface BookmarkRow {
  id: string;
  userId: string;
  lessonId: string;
  createdAt: Date;
  lesson?: {
    id: string;
    slug: string;
    title: string;
    description: string;
    module?: { slug: string; title: string };
  };
}

/** Adds the bookmark if absent, removes it if present. Returns what
 * happened, so the button can update its label from the response. */
export async function toggleBookmark(
  db: LessonsDb,
  caller: RoleHolder,
  ownerId: string,
  lessonId: string
): Promise<{ bookmarked: boolean }> {
  requireOwnOrRole(caller, ownerId, "ADMIN");
  const lesson = await db.lesson.findUnique({ where: { id: lessonId } });
  if (!lesson) {
    throw new NotFoundError("That lesson does not exist.");
  }
  const existing = (await db.bookmark.findUnique({
    where: { userId_lessonId: { userId: ownerId, lessonId } },
  })) as unknown as BookmarkRow | null;
  if (existing) {
    await db.bookmark.deleteMany({ where: { userId: ownerId, lessonId } });
    await logAudit(db, {
      userId: caller.id,
      type: "bookmark_remove",
      outcome: "success",
      resourceId: lessonId,
      severity: "info",
    });
    return { bookmarked: false };
  }
  await db.bookmark.create({ data: { userId: ownerId, lessonId } });
  await logAudit(db, {
    userId: caller.id,
    type: "bookmark_add",
    outcome: "success",
    resourceId: lessonId,
    severity: "info",
  });
  return { bookmarked: true };
}

export async function isBookmarked(
  db: LessonsDb,
  userId: string,
  lessonId: string
): Promise<boolean> {
  const existing = (await db.bookmark.findUnique({
    where: { userId_lessonId: { userId, lessonId } },
  })) as unknown as BookmarkRow | null;
  return existing !== null;
}

/** The caller's bookmarks, newest first, with lesson and module info
 * so the dashboard can link straight to each lesson. */
export async function listBookmarks(
  db: LessonsDb,
  caller: RoleHolder,
  ownerId: string
): Promise<BookmarkEntry[]> {
  requireOwnOrRole(caller, ownerId, "ADMIN");
  const rows = (await db.bookmark.findMany({
    where: { userId: ownerId },
    orderBy: { createdAt: "desc" },
    include: { lesson: { include: { module: true } } },
  })) as unknown as BookmarkRow[];
  return rows
    .filter((row) => row.lesson !== undefined)
    .map((row) => ({
      lessonId: row.lessonId,
      lessonSlug: row.lesson!.slug,
      lessonTitle: row.lesson!.title,
      lessonDescription: row.lesson!.description,
      moduleSlug: row.lesson!.module?.slug ?? "",
      moduleTitle: row.lesson!.module?.title ?? "",
      createdAt: row.createdAt,
    }));
}
