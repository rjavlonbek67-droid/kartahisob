import "dotenv/config";
import { defineConfig } from "prisma/config";

const databaseUrl = process.env.DATABASE_URL ?? "";
const postgres =
  process.env.RENDER === "true" ||
  databaseUrl.startsWith("postgres://") ||
  databaseUrl.startsWith("postgresql://");

const prismaArgs = process.argv.join(" ");
const needsDatabaseUrl =
  /\b(?:migrate|db|studio)\b/.test(prismaArgs) ||
  prismaArgs.includes("generate --sql");

if (needsDatabaseUrl && !databaseUrl) {
  throw new Error(
    "DATABASE_URL is required for Prisma migrations and database commands.",
  );
}

export default defineConfig({
  schema: postgres ? "prisma/schema.prisma" : "prisma/schema.sqlite.prisma",
  migrations: {
    path: postgres ? "prisma/migrations" : "prisma/migrations-sqlite",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // prisma generate loads this file and must succeed when DATABASE_URL is absent.
    url: databaseUrl,
  },
});
