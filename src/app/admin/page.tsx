import { cookies } from "next/headers";
import Link from "next/link";
import { SESSION_COOKIE_NAME, getSessionFromCookie } from "@/lib/session";
import { sessionDb } from "@/lib/session-store";
import AdminDashboard from "./dashboard";

// No `dynamic` export here: reading cookies() below already makes
// this page render per request, which is what the role check needs.
// `instant = false` tells Next.js this route blocks on that per-request
// check instead of prerendering.
export const instant = false;

/**
 * Admin security dashboard. The role check runs here, on the server,
 * before anything renders: a non-admin sees a 403 page, never a
 * redirect loop, and the API routes enforce the same check again.
 */
export default async function AdminPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  const cookieHeader = token ? `${SESSION_COOKIE_NAME}=${token}` : null;
  const found = await getSessionFromCookie(sessionDb, cookieHeader);

  if (!found || found.user.role !== "ADMIN") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <main className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-6 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-2xl font-bold tracking-tight">
            403 — Not allowed
          </h1>
          <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            This page is for administrators only. If you think you should
            have access, ask an administrator to check your account role.
          </p>
          <p className="mt-6">
            <Link className="underline underline-offset-2" href="/">
              Back to DSA Learning Studio
            </Link>
          </p>
        </main>
      </div>
    );
  }

  return <AdminDashboard />;
}
