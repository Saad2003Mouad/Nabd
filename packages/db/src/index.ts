import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Production was deployed with `connection_limit=1`, which makes Prisma queue
 * every parallel dashboard query behind one connection. Pages that load 10+
 * aggregates in parallel then hit `pool_timeout` and fail with P2024 even
 * though the database is healthy. Enforce a small working pool and a longer
 * queue timeout here so every service gets the same behavior regardless of
 * how the dashboard environment variable was entered.
 */
function normalizedDatabaseUrl(rawUrl: string | undefined) {
  if (!rawUrl) return undefined;
  try {
    const url = new URL(rawUrl);
    const limit = Number(url.searchParams.get('connection_limit') ?? Number.NaN);
    if (!Number.isFinite(limit) || limit < 15) {
      url.searchParams.set('connection_limit', '15');
    }
    const timeout = Number(url.searchParams.get('pool_timeout') ?? Number.NaN);
    if (!Number.isFinite(timeout) || timeout < 30) {
      url.searchParams.set('pool_timeout', '30');
    }
    return url.toString();
  } catch {
    return rawUrl;
  }
}

const databaseUrl = normalizedDatabaseUrl(process.env.NABD_DATABASE_URL);

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(databaseUrl ? { datasourceUrl: databaseUrl } : {}),
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export * from '@prisma/client';
