import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { isPostgresUrl, resolveDatabaseUrl } from "./db-url";

function needsRenderSsl(connectionString: string) {
  return (
    connectionString.includes("render.com") ||
    connectionString.includes("sslmode=require")
  );
}

export function createPrismaClient() {
  const connectionString = resolveDatabaseUrl();

  if (isPostgresUrl(connectionString)) {
    const adapter = new PrismaPg({
      connectionString,
      ssl: needsRenderSsl(connectionString)
        ? { rejectUnauthorized: false }
        : undefined,
    });
    return new PrismaClient({ adapter });
  }

  const adapter = new PrismaBetterSqlite3({ url: connectionString });
  return new PrismaClient({ adapter });
}
