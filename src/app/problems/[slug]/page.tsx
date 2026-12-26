import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { staticProblemDetail } from "@/lib/curriculum-static";
import { getProblemBySlug, type ProblemDetail } from "@/lib/problems";
import { NotFoundError } from "@/lib/lessons";
import { getSessionFromCookie, SESSION_COOKIE_NAME } from "@/lib/session";
import { problemsDb, sessionDb } from "@/lib/session-store";
import { ProblemRunner } from "@/components/problem-runner";
import { can } from "@/lib/rbac";
import { Alert, PageContainer } from "@/components/ui";

// Reading cookies() below makes this page render per request; `instant
// = false` tells Next.js this route blocks on that per-request check
// instead of prerendering (same pattern as the lesson page).
export const instant = false;

/**
 * /problems/[slug] — the coding workspace for one problem. The problem
 * statement is public to read. Server-side execution is admin-only
 * until the runner is isolated; everyone else runs the JavaScript
 * sample tests in their browser. The API still enforces this itself —
 * the flag below only shapes what the page offers. If the
 * database is down, the statement is served from the static
 * curriculum and running code will report the failure honestly.
 */
export default async function ProblemPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let problem: ProblemDetail | null = null;
  let signedIn = false;
  let canRunOnServer = false;
  let databaseDown = false;
  try {
    problem = await getProblemBySlug(problemsDb, slug);
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
    const cookieHeader = token ? `${SESSION_COOKIE_NAME}=${token}` : null;
    const found = await getSessionFromCookie(sessionDb, cookieHeader);
    signedIn = found !== null;
    canRunOnServer = found !== null && can(found.user, "code.execute.server");
  } catch (error) {
    if (error instanceof NotFoundError) {
      notFound();
    }
    databaseDown = true;
    problem = staticProblemDetail(slug);
    if (!problem) {
      notFound();
    }
  }

  if (!problem) {
    notFound();
  }

  return (
    <PageContainer wide>
      {databaseDown ? (
        <div className="mb-6">
          <Alert tone="warning" title="Live services are unavailable">
            The database cannot be reached right now, so this problem is
            shown from the static curriculum. Reading and editing work;
            running and submitting code will fail until it returns.
          </Alert>
        </div>
      ) : null}
      <ProblemRunner
        problem={problem}
        signedIn={signedIn}
        canRunOnServer={canRunOnServer}
      />
    </PageContainer>
  );
}
