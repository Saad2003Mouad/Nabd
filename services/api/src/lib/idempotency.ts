import { createHash } from 'node:crypto';
import { prisma } from '@nabd/db';
import { HttpError } from '@nabd/auth';

const DEFAULT_TTL_MS = 24 * 60 * 60_000;

function canonicalPayloadHash(payload: unknown): string {
  const serialized = JSON.stringify(payload ?? null);
  return createHash('sha256').update(serialized).digest('hex');
}

export type IdempotentExecutionResult<T> = {
  data: T;
  replayed: boolean;
};

/**
 * Execute an API write operation with optional `Idempotency-Key` header support
 * backed by the PostgreSQL `IdempotencyKey` table. Prevents duplicate bookings,
 * prescriptions, referrals, invoices, or payments on network retries.
 */
export async function withIdempotency<T>(
  request: Request,
  context: {
    userId?: string | null;
    organizationId?: string | null;
    endpoint: string;
    payload: unknown;
    ttlMs?: number;
  },
  execute: () => Promise<T>,
): Promise<IdempotentExecutionResult<T>> {
  const rawKey = request.headers.get('idempotency-key')?.trim();
  if (!rawKey) {
    return { data: await execute(), replayed: false };
  }
  if (rawKey.length < 8 || rawKey.length > 120) {
    throw new HttpError(422, 'INVALID_IDEMPOTENCY_KEY', 'صيغة مفتاح منع التكرار غير صالحة');
  }

  const scopedKey = `${context.endpoint}:${context.userId ?? 'anon'}:${rawKey}`;
  const requestHash = canonicalPayloadHash(context.payload);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + (context.ttlMs ?? DEFAULT_TTL_MS));

  const existing = await prisma.idempotencyKey.findUnique({ where: { key: scopedKey } });
  if (existing && existing.expiresAt > now) {
    if (existing.requestHash && existing.requestHash !== requestHash) {
      throw new HttpError(409, 'IDEMPOTENCY_CONFLICT', 'تم استخدام مفتاح منع التكرار مع بيانات طلب مختلفة');
    }
    if (existing.response !== null && existing.response !== undefined) {
      return { data: existing.response as T, replayed: true };
    }
    throw new HttpError(409, 'IDEMPOTENCY_IN_FLIGHT', 'نفس الطلب قيد المعالجة حاليًا');
  }

  if (existing) {
    await prisma.idempotencyKey.delete({ where: { id: existing.id } }).catch(() => null);
  }

  await prisma.idempotencyKey.create({
    data: {
      key: scopedKey,
      userId: context.userId ?? null,
      organizationId: context.organizationId ?? null,
      endpoint: context.endpoint,
      requestHash,
      expiresAt,
    },
  });

  try {
    const data = await execute();
    await prisma.idempotencyKey.update({
      where: { key: scopedKey },
      data: { response: JSON.parse(JSON.stringify(data)) },
    });
    return { data, replayed: false };
  } catch (error) {
    await prisma.idempotencyKey.delete({ where: { key: scopedKey } }).catch(() => null);
    throw error;
  }
}
