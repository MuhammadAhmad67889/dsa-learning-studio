import { cookies } from "next/headers";
import { PracticeExplorer } from "@/components/practice-explorer";
import { Alert, PageContainer, PageHeader } from "@/components/ui";
import { staticPracticeProblems } from "@/lib/curriculum-static";
import { getSessionFromCookie, SESSION_COOKIE_NAME } from "@/lib/session";
import { problemsDb, sessionDb } from "@/lib/session-store";

export const instant = false;

export const metadata = { title: "Practice" };

/**
 * /practice — all 24 coding problems with topic and difficulty
 * filters. Problem metadata comes from the curriculum; solved marks
 * come from the signed-in student's accepted submissions. If the
 * database is down, problems still list, without solved marks.
 */
export default async function PracticePage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  const cookieHeader = token ? `${SESSION_COOKIE_NAME}=${token}` : null;

  const problems = staticPracticeProblems();
  let signedIn = false;
  let databaseDown = false;

  try {
    const found = await getSessionFromCookie(sessionDb, cookieHeader);
    signedIn = found !== null;
    if (found) {
      const accepted = (await problemsDb.submission.findMany({
        where: { userId: found.user.id, status: "ACCEPTED" },
        include: { problem: true },
      })) as unknown as { problem?: { slug: string } }[];
      const solvedSlugs = new Set(
        accepted
          .map((row) => row.problem?.slug)
          .filter((slug): slug is string => typeof slug === "string")
      );
      for (const problem of problems) {
        problem.solved = solvedSlugs.has(problem.slug);
      }
    }
  } catch {
    databaseDown = true;
  }

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Practice"
        title="Coding practice"
        description="One problem for every lesson — 24 in total. Filter by topic or difficulty and run the JavaScript sample tests in your browser. Server-side submits are limited to admin accounts for now."
      />
      {databaseDown ? (
        <div className="mt-6">
          <Alert tone="warning" title="Solved marks are unavailable">
            The database cannot be reached right now, so solved state
            cannot be shown. The problem list itself is complete.
          </Alert>
        </div>
      ) : null}
      <div className="mt-8">
        <PracticeExplorer problems={problems} signedIn={signedIn} />
      </div>
    </PageContainer>
  );
}
