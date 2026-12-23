export function isPostgresUrl(url: string) {
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

export function isProductionRuntime() {
  return process.env.NODE_ENV === "production" || process.env.RENDER === "true";
}

export function resolveDatabaseUrl() {
  const url = process.env.DATABASE_URL;
  if (url) {
    return url;
  }

  if (isProductionRuntime()) {
    throw new Error("DATABASE_URL is required at runtime.");
  }

  return "file:./prisma/dev.db";
}

export function usesPostgres() {
  return isPostgresUrl(resolveDatabaseUrl());
}
