import { PrismaClient } from "@prisma/client";

// One client per process. Next.js dev mode reloads modules, so the client
// is kept on a global to avoid opening a new connection pool on each reload.
const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
