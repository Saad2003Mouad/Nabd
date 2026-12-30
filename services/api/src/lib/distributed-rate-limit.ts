import { prisma } from '@nabd/db';
import { HttpError } from '@nabd/auth';

type MemoryBucket = { count: number; resetAt: number };
const memoryBuckets = new Map<string, MemoryBucket>();

export type DistributedLimitMode = 'upstash-redis' | 'postgres' | 'memory-fallback';

export type RateLimitOptions = {
  key: string;
  limit: number;
  windowMs: number;
  /**
   * 'closed': fail with 503 if the distributed store is unavailable in production
   *           (used for login, registration, MFA, and break-glass).
   * 'open': fall back to bounded in-memory bucket if distributed store is down.
   */
  failPolicy?: 'closed' | 'open';
};

export function activeDistributedRateLimitMode(): DistributedLimitMode {
  if (process.env.UPSTASH_REDIS_REST_URL?.trim() && process.env.UPSTASH_REDIS_REST_TOKEN?.trim()) {
    return 'upstash-redis';
  }
  if (process.env.NABD_DATABASE_URL?.trim()) {
    return 'postgres';
  }
  return 'memory-fallback';
}

function memoryLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const bucket = memoryBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    throw new HttpError(429, 'RATE_LIMITED', 'عدد المحاولات كبير. حاول بعد قليل.');
  }
  if (memoryBuckets.size > 5000) {
    for (const [k, v] of memoryBuckets) {
      if (v.resetAt <= now) memoryBuckets.delete(k);
    }
  }
}

async function upstashIncrement(key: string, windowMs: number): Promise<number> {
  const baseUrl = process.env.UPSTASH_REDIS_REST_URL!.trim().replace(/\/+$/, '');
  const token = process.env.UPSTASH_REDIS_REST_TOKEN!.trim();
  const res = await fetch(`${baseUrl}/pipeline`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify([
      ['INCR', `nabd:rl:${key}`],
      ['PEXPIRE', `nabd:rl:${key}`, String(windowMs), 'NX'],
    ]),
    signal: AbortSignal.timeout(2_500),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`UPSTASH_HTTP_${res.status}`);
  const payload = (await res.json()) as Array<{ result?: number }>;
  const count = Number(payload?.[0]?.result ?? 0);
  if (!Number.isFinite(count) || count <= 0) throw new Error('UPSTASH_INVALID_COUNT');
  return count;
}

async function postgresIncrement(key: string, windowMs: number): Promise<number> {
  const nextReset = new Date(Date.now() + windowMs);
  const rows = await prisma.$queryRaw<Array<{ count: number }>>`
    INSERT INTO "RateLimitBucket" ("key", "count", "resetAt", "updatedAt")
    VALUES (${key}, 1, ${nextReset}, NOW())
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimitBucket"."resetAt" <= NOW() THEN 1 ELSE "RateLimitBucket"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimitBucket"."resetAt" <= NOW() THEN ${nextReset} ELSE "RateLimitBucket"."resetAt" END,
      "updatedAt" = NOW()
    RETURNING "count"
  `;
  return Number(rows?.[0]?.count ?? 1);
}

/**
 * Multi-runtime distributed rate limiter.
 * Uses Upstash Redis REST when configured, otherwise atomic PostgreSQL
 * RateLimitBucket upserts shared across Vercel serverless runtimes.
 */
export async function enforceRateLimit({
  key,
  limit,
  windowMs,
  failPolicy = 'open',
}: RateLimitOptions): Promise<{ mode: DistributedLimitMode; count?: number }> {
  const mode = activeDistributedRateLimitMode();
  if (mode === 'upstash-redis') {
    try {
      const count = await upstashIncrement(key, windowMs);
      if (count > limit) {
        throw new HttpError(429, 'RATE_LIMITED', 'عدد المحاولات كبير. حاول بعد قليل.');
      }
      return { mode, count };
    } catch (error) {
      if (error instanceof HttpError) throw error;
      console.error('[rate-limit] Upstash Redis unavailable', error instanceof Error ? error.message : error);
      // Fall through to Postgres before deciding fail-closed
    }
  }

  if (process.env.NABD_DATABASE_URL?.trim()) {
    try {
      const count = await postgresIncrement(key, windowMs);
      if (count > limit) {
        throw new HttpError(429, 'RATE_LIMITED', 'عدد المحاولات كبير. حاول بعد قليل.');
      }
      return { mode: 'postgres', count };
    } catch (error) {
      if (error instanceof HttpError) throw error;
      console.error('[rate-limit] Postgres distributed limiter error', error instanceof Error ? error.message : error);
      if (failPolicy === 'closed' && process.env.NODE_ENV === 'production') {
        throw new HttpError(503, 'RATE_LIMITER_UNAVAILABLE', 'تعذر التحقق من حد الطلبات الآن. حاول لاحقًا.');
      }
    }
  } else if (failPolicy === 'closed' && process.env.NODE_ENV === 'production') {
    throw new HttpError(503, 'RATE_LIMITER_UNAVAILABLE', 'لا يتوفر مخزن موزع للتحقق من حد الطلبات.');
  }

  memoryLimit(key, limit, windowMs);
  return { mode: 'memory-fallback' };
}
