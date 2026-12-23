export function isPostgresUrl(url: string) {
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

export function resolveDatabaseUrl() {
  const url = process.env.DATABASE_URL;
  if (url) {
    return url;
  }

  const productionRuntime =
    process.env.NODE_ENV === "production" || process.env.RENDER === "true";

  if (productionRuntime) {
    throw new Error("DATABASE_URL is required at runtime.");
  }

  return "file:./prisma/dev.db";
}

export function usesPostgres() {
  return isPostgresUrl(resolveDatabaseUrl());
}
