import { NextResponse, connection } from "next/server";
import { checkDatabase } from "@/lib/health";
import { handleApi } from "@/lib/http";

/**
 * GET /api/health — public liveness check for the deploy and for
 * uptime monitoring. No auth, no secrets, no details: the body is
 * always { status: "ok", database: "up" | "down" }.
 *
 * The database client is imported inside the handler so a missing or
 * broken DATABASE_URL cannot stop this route from answering: the probe
 * fails and the route honestly reports "down" instead. The probe is a
 * plain Prisma model query (no raw SQL anywhere in the codebase), so
 * it also reports "down" until migrations have created the tables.
 *
 * `connection()` keeps the route dynamic under `cacheComponents`: a
 * health answer must be computed per request, never prerendered once
 * at build time.
 */
export async function GET(): Promise<NextResponse> {
  await connection();
  return handleApi(async () => {
    const database = await checkDatabase(async () => {
      const { prisma } = await import("@/lib/prisma");
      await prisma.user.count();
    });
    return NextResponse.json({ status: "ok", database });
  });
}
