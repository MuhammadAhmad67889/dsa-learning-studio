import "dotenv/config";
import { defineConfig } from "prisma/config";

// With a config file present, Prisma skips its own .env loading, so the
// .env file is loaded here. The fallback URL is a dummy local address used
// only so offline commands (validate, generate) work without a database;
// any command that actually connects will fail honestly if DATABASE_URL
// is not set to a real database.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url:
      process.env.DATABASE_URL ??
      "postgresql://user:pass@localhost:5432/dsa",
  },
});
