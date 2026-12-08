import { cookies } from "next/headers";
import Link from "next/link";
import { listBookmarks, type BookmarkEntry } from "@/lib/bookmarks";
import { getSessionFromCookie, SESSION_COOKIE_NAME } from "@/lib/session";
import { lessonsDb, sessionDb } from "@/lib/session-store";
import {
  Alert,
  ButtonLink,
  Card,
  EmptyState,
  PageContainer,
  PageHeader,
} from "@/components/ui";

export const instant = false;

export const metadata = { title: "Bookmarks" };

/**
 * /bookmarks — the signed-in student's saved lessons, newest first,
 * from persisted bookmark rows. Guests get a clear signed-out state.
 */
export default async function BookmarksPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  const cookieHeader = token ? `${SESSION_COOKIE_NAME}=${token}` : null;

  let signedIn = false;
  let bookmarks: BookmarkEntry[] = [];
  let databaseDown = false;
  try {
    const found = await getSessionFromCookie(sessionDb, cookieHeader);
    signedIn = found !== null;
    if (found) {
      bookmarks = await listBookmarks(lessonsDb, found.user, found.user.id);
    }
  } catch {
    databaseDown = true;
  }

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Bookmarks"
        title="Saved lessons"
        description="Lessons you bookmarked to revisit, newest first."
      />

      {databaseDown ? (
        <div className="mt-8">
          <Alert tone="warning" title="Bookmarks are unavailable">
            The database cannot be reached right now. Your bookmarks are
            stored on the server and will return when it is back.
          </Alert>
        </div>
      ) : !signedIn ? (
        <div className="mt-8">
          <EmptyState
            title="Sign in to see your bookmarks"
            description="Bookmarks are saved to your account, so they are here whenever you come back. Reading lessons does not need an account."
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <ButtonLink href="/login">Sign in</ButtonLink>
                <ButtonLink href="/register" variant="secondary">
                  Create account
                </ButtonLink>
              </div>
            }
          />
        </div>
      ) : bookmarks.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No bookmarks yet"
            description="Use the bookmark button on any lesson and it will be saved here for quick return."
            action={<ButtonLink href="/lessons">Browse lessons</ButtonLink>}
          />
        </div>
      ) : (
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {bookmarks.map((bookmark) => (
            <li key={bookmark.lessonId}>
              <Card className="flex h-full flex-col p-5">
                <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                  ★ {bookmark.moduleTitle}
                </p>
                <h2 className="mt-1 text-lg font-semibold">
                  <Link
                    href={`/lessons/${bookmark.moduleSlug}/${bookmark.lessonSlug}`}
                    className="hover:underline"
                  >
                    {bookmark.lessonTitle}
                  </Link>
                </h2>
                <p className="mt-1 flex-1 text-sm leading-6 text-muted">
                  {bookmark.lessonDescription}
                </p>
                <p className="mt-3 text-sm text-muted">
                  Saved {new Date(bookmark.createdAt).toLocaleDateString()}
                </p>
                <p className="mt-4">
                  <ButtonLink
                    href={`/lessons/${bookmark.moduleSlug}/${bookmark.lessonSlug}`}
                    variant="secondary"
                  >
                    Open lesson →
                  </ButtonLink>
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
