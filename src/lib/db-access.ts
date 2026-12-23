import { isDatabaseConfigured, isProductionRuntime } from "@/lib/db-url";

export async function tryDb<T>(operation: () => Promise<T>): Promise<T | null> {
  if (!isDatabaseConfigured() && isProductionRuntime()) {
    return null;
  }

  try {
    return await operation();
  } catch {
    return null;
  }
}

export function databaseUnavailableResponse() {
  return Response.json(
    { error: "Database unavailable", fallback: "localStorage" },
    { status: 500 },
  );
}
