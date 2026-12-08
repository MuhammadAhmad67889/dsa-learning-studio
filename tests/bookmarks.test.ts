import { describe, expect, it } from "vitest";
import {
  isBookmarked,
  listBookmarks,
  toggleBookmark,
} from "../src/lib/bookmarks";
import { ForbiddenError } from "../src/lib/rbac";
import { FakeDb, seedFakeCurriculum } from "./fake-db";

const ALICE = { id: "alice", role: "STUDENT" };
const BOB = { id: "bob", role: "STUDENT" };
const ADMIN = { id: "admin", role: "ADMIN" };

function seededDb(): FakeDb {
  const db = new FakeDb();
  seedFakeCurriculum(db);
  return db;
}

describe("toggleBookmark", () => {
  it("adds a bookmark, then removes it on a second toggle", async () => {
    const db = seededDb();
    const lessonsDb = db.asLessonsDb();
    const added = await toggleBookmark(
      lessonsDb,
      ALICE,
      ALICE.id,
      "lesson-arrays-the-basics"
    );
    expect(added.bookmarked).toBe(true);
    expect(await isBookmarked(lessonsDb, ALICE.id, "lesson-arrays-the-basics")).toBe(true);
    expect(db.bookmarks).toHaveLength(1);

    const removed = await toggleBookmark(
      lessonsDb,
      ALICE,
      ALICE.id,
      "lesson-arrays-the-basics"
    );
    expect(removed.bookmarked).toBe(false);
    expect(await isBookmarked(lessonsDb, ALICE.id, "lesson-arrays-the-basics")).toBe(false);
    expect(db.bookmarks).toHaveLength(0);
  });

  it("refuses an unknown lesson", async () => {
    const db = seededDb();
    await expect(
      toggleBookmark(db.asLessonsDb(), ALICE, ALICE.id, "lesson-nope")
    ).rejects.toMatchObject({ status: 404 });
  });

  it("refuses when one user toggles another user's bookmark", async () => {
    const db = seededDb();
    await expect(
      toggleBookmark(
        db.asLessonsDb(),
        BOB,
        ALICE.id,
        "lesson-arrays-the-basics"
      )
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(db.bookmarks).toHaveLength(0);
  });

  it("lets an admin toggle a bookmark for another account", async () => {
    const db = seededDb();
    const result = await toggleBookmark(
      db.asLessonsDb(),
      ADMIN,
      ALICE.id,
      "lesson-arrays-the-basics"
    );
    expect(result.bookmarked).toBe(true);
    expect(db.bookmarks).toHaveLength(1);
  });

  it("lists bookmarks with lesson and module info, newest first", async () => {
    const db = seededDb();
    const lessonsDb = db.asLessonsDb();
    // Explicit dates: two bookmarks created in the same millisecond
    // would tie on createdAt, so the order is set with real dates.
    await db.bookmark.create({
      data: {
        userId: ALICE.id,
        lessonId: "lesson-arrays-the-basics",
        createdAt: new Date("2026-12-06T10:00:00Z"),
      },
    });
    await db.bookmark.create({
      data: {
        userId: ALICE.id,
        lessonId: "lesson-two-pointers",
        createdAt: new Date("2026-12-07T10:00:00Z"),
      },
    });
    const listed = await listBookmarks(lessonsDb, ALICE, ALICE.id);
    expect(listed).toHaveLength(2);
    expect(listed[0].lessonSlug).toBe("two-pointers");
    expect(listed[0].lessonTitle).toBe("Two Pointers");
    expect(listed[0].moduleSlug).toBe("arrays-and-strings");
    expect(listed[0].moduleTitle).toBe("Arrays & Strings");
    expect(listed[1].lessonSlug).toBe("arrays-the-basics");
  });

  it("refuses to list another user's bookmarks", async () => {
    const db = seededDb();
    await expect(
      listBookmarks(db.asLessonsDb(), BOB, ALICE.id)
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
