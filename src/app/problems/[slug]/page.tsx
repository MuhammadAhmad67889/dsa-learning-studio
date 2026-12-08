import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getProblemBySlug } from "@/lib/problems";
import { NotFoundError } from "@/lib/lessons";
import { getSessionFromCookie, SESSION_COOKIE_NAME } from "@/lib/session";
import { problemsDb, sessionDb } from "@/lib/session-store";
import { ProblemRunner } from "@/components/problem-runner";

// Reading cookies() below makes this page render per request; `instant
// = false` tells Next.js this route blocks on that per-request check
// instead of prerendering (same pattern as the lesson page).
export const instant = false;

/**
 * /problems/[slug] — the coding workspace for one problem. The problem
 * statement is public to read; running or submitting code needs a
 * signed-in account, and the API answers a guest with a 401.
 */
export default async function ProblemPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let problem;
  try {
    problem = await getProblemBySlug(problemsDb, slug);
  } catch (error) {
    if (error instanceof NotFoundError) {
      notFound();
    }
    throw error;
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  const cookieHeader = token ? `${SESSION_COOKIE_NAME}=${token}` : null;
  const found = await getSessionFromCookie(sessionDb, cookieHeader);

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <main className="mx-auto w-full max-w-3xl px-6 py-12">
        <ProblemRunner problem={problem} signedIn={found !== null} />
      </main>
    </div>
  );
}
