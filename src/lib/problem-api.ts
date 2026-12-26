import { getExecutionProvider, type ExecutionProvider } from "./execution";
import type { ProblemsDb, SessionDb } from "./db";
import {
  getProblemBySlug,
  listSubmissions,
  runProblemTests,
  runVisibleTests,
  validateSubmissionInput,
} from "./problems";
import { NotFoundError } from "./lessons";
import { TokenBucketRateLimiter } from "./rate-limit";
import { can, ForbiddenError, requireRole } from "./rbac";
import { getSessionFromCookie, requireAuth } from "./session";

/**
 * The logic behind the problem API routes, kept separate from the route
 * handlers so tests can run it against a fake database. Route handlers
 * are thin wrappers: they call one function here and turn the result
 * into a response. Every function returns { status, body }.
 *
 * CSRF and the generic API rate limit run in the proxy before any of
 * these are reached. Auth and ownership are checked here, per call.
 * Hidden test cases are never in any response: getProblemBySlug returns
 * visible cases only, and run/submit responses mask hidden cases.
 */

export type ProblemApiDb = ProblemsDb & SessionDb;

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

async function signedInStudent(
  db: ProblemApiDb,
  cookieHeader: string | null
): Promise<{ id: string; role: string }> {
  const found = await requireAuth(db, cookieHeader);
  requireRole(found.user, "STUDENT", "INSTRUCTOR", "ADMIN");
  return found.user;
}

/**
 * Server-side execution is admin-only until the runner is properly
 * isolated. A regular account gets a plain 403 before any code is
 * validated or handed to the execution provider; the browser sample
 * run stays available to everyone.
 */
async function serverExecutionUser(
  db: ProblemApiDb,
  cookieHeader: string | null
): Promise<{ id: string; role: string }> {
  const found = await requireAuth(db, cookieHeader);
  if (!can(found.user, "code.execute.server")) {
    throw new ForbiddenError(
      "Running code on the server is limited to admin accounts for now. " +
        "You can run the JavaScript sample tests in your browser instead."
    );
  }
  return found.user;
}

/** GET /api/problems/[slug] — problem detail. Public to read, like a
 * lesson; the response never contains hidden test cases. */
export async function getProblemApi(
  db: ProblemApiDb,
  cookieHeader: string | null,
  slug: string
): Promise<ApiResult> {
  // The cookie is read so a signed-in caller is known to later calls;
  // the problem itself is public, so the session is not required here.
  await getSessionFromCookie(db, cookieHeader);
  const problem = await getProblemBySlug(db, slug);
  return { status: 200, body: { problem } };
}

export interface ProblemRunBody {
  code: unknown;
  language: unknown;
}

export interface ProblemApiOptions {
  provider?: ExecutionProvider;
  limiter?: TokenBucketRateLimiter;
}

/** POST /api/problems/[slug]/run — trial run against visible cases only.
 * Admin only (see serverExecutionUser); no submission row is created. */
export async function runProblemApi(
  db: ProblemApiDb,
  cookieHeader: string | null,
  slug: string,
  body: ProblemRunBody,
  options: ProblemApiOptions = {}
): Promise<ApiResult> {
  const user = await serverExecutionUser(db, cookieHeader);
  const input = validateSubmissionInput(body.code, body.language);
  const provider = options.provider ?? getExecutionProvider();
  const result = await runVisibleTests(
    db,
    provider,
    user.id,
    slug,
    input.code,
    input.language,
    options.limiter
  );
  return { status: 200, body: { run: result } };
}

/** POST /api/problems/[slug]/submit — full run against all cases, with a
 * submission row. Admin only (see serverExecutionUser). Hidden cases are
 * masked in the reply. */
export async function submitProblemApi(
  db: ProblemApiDb,
  cookieHeader: string | null,
  slug: string,
  body: ProblemRunBody,
  options: ProblemApiOptions = {}
): Promise<ApiResult> {
  const user = await serverExecutionUser(db, cookieHeader);
  const input = validateSubmissionInput(body.code, body.language);
  // The service works by problem id, so resolve the slug first; a
  // missing problem is a 404 before any code runs.
  const dbProblem = (await db.problem.findUnique({
    where: { slug },
  })) as unknown as { id: string } | null;
  if (!dbProblem) {
    throw new NotFoundError("That problem does not exist.");
  }
  const provider = options.provider ?? getExecutionProvider();
  const result = await runProblemTests(
    db,
    provider,
    user.id,
    dbProblem.id,
    input.code,
    input.language,
    options.limiter
  );
  return { status: 200, body: { submission: result } };
}

/** GET /api/problems/[slug]/submissions — the caller's own submissions,
 * newest first, paginated. An instructor or admin may pass ?userId= to
 * read another user's submissions for this problem. */
export async function listSubmissionsApi(
  db: ProblemApiDb,
  cookieHeader: string | null,
  slug: string,
  query: { page?: number; pageSize?: number; userId?: string }
): Promise<ApiResult> {
  const user = await signedInStudent(db, cookieHeader);
  const result = await listSubmissions(db, user, slug, query);
  return { status: 200, body: { ...result } };
}
