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
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-md px-4 py-14">
        <div className="rounded-card border border-border bg-surface p-6 text-center shadow-card">
          <h1 className="text-2xl font-bold tracking-tight">
            403 — Not allowed
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            This page is for administrators only. If you think you should
            have access, ask an administrator to check your account role.
          </p>
          <p className="mt-6">
            <Link className="underline underline-offset-2" href="/">
              Back to DSA Learning Studio
            </Link>
          </p>
        </div>
      </main>
    );
  }

  return <AdminDashboard />;
}
