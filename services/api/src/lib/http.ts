import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { HttpError } from '@nabd/auth';
import { enforceRateLimit } from './distributed-rate-limit';
import { logStructured } from './observability';

export { enforceRateLimit };

export function newRequestId() {
  return crypto.randomUUID();
}

export function ok<T>(data: T, init?: ResponseInit) {
  const requestId = newRequestId();
  return NextResponse.json(
    { ok: true, data, requestId },
    {
      ...init,
      headers: {
        'cache-control': 'no-store',
        'x-request-id': requestId,
        ...(init?.headers ?? {}),
      },
    },
  );
}

export function fail(status: number, code: string, message: string, details?: unknown) {
  const requestId = newRequestId();
  return NextResponse.json(
    { ok: false, error: { code, message, details }, requestId },
    {
      status,
      headers: {
        'cache-control': 'no-store',
        'x-request-id': requestId,
      },
    },
  );
}

export async function readJson(request: Request) {
  try {
    return (await request.json()) as unknown;
  } catch {
    throw new HttpError(400, 'INVALID_JSON', 'صيغة الطلب غير صحيحة');
  }
}

export function clientIp(request: Request) {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() || null;
  return request.headers.get('x-real-ip') || null;
}

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

/**
 * Small in-process limiter for auth and public write endpoints.
 * It is intentionally not a distributed limiter; production deployments
 * should back this with Redis or the platform edge (documented in SECURITY.md).
 */
export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    throw new HttpError(429, 'RATE_LIMITED', 'عدد المحاولات كبير. حاول بعد قليل.');
  }
  if (buckets.size > 5000) {
    for (const [bucketKey, value] of buckets) {
      if (value.resetAt <= now) buckets.delete(bucketKey);
    }
  }
}

export function handleError(error: unknown) {
  if (error instanceof ZodError) {
    return fail(
      422,
      'VALIDATION_ERROR',
      'تحقق من الحقول المدخلة',
      error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    );
  }

  if (error instanceof HttpError) {
    return fail(error.status, error.code, error.message);
  }

  const known = error as { code?: string; meta?: { target?: string[] } };
  if (known?.code === 'P2002') {
    return fail(409, 'CONFLICT', 'هذا السجل موجود مسبقًا', known.meta?.target);
  }
  if (known?.code === 'P2025') {
    return fail(404, 'NOT_FOUND', 'العنصر غير موجود');
  }

  logStructured('error', 'api.unhandled_error', {
    error: error instanceof Error ? error.message : String(error),
    code: known?.code ?? null,
  });
  return fail(500, 'INTERNAL_ERROR', 'حدث خطأ غير متوقع. حاول لاحقًا.');
}

export function parsePagination(url: URL) {
  const page = Math.max(1, Number(url.searchParams.get('page') || 1) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(url.searchParams.get('pageSize') || 12) || 12));
  return { page, pageSize };
}
