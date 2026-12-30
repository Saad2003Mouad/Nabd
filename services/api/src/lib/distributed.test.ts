import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { prisma } from '@nabd/db';
import { processDueOutboxEvents } from '../../../../packages/core/src/outbox';
import { getCircuitBreaker, listCircuitSnapshots } from './circuit-breaker';
import { getPublicCached, invalidatePublicCache } from './cache';
import { enforceRateLimit } from './distributed-rate-limit';
import { verifyTotpCode } from './totp';
import { withIdempotency } from './idempotency';

function generateTotp(secretBase32: string, now = Date.now()): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = secretBase32.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const counter = Math.floor(now / 30_000);
  const msg = Buffer.alloc(8);
  msg.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  msg.writeUInt32BE(counter >>> 0, 4);
  const hmac = createHmac('sha1', Buffer.from(out)).update(msg).digest();
  const pos = hmac[hmac.length - 1] & 0x0f;
  const bin =
    ((hmac[pos] & 0x7f) << 24)
    | ((hmac[pos + 1] & 0xff) << 16)
    | ((hmac[pos + 2] & 0xff) << 8)
    | (hmac[pos + 3] & 0xff);
  return String(bin % 1_000_000).padStart(6, '0');
}

test('circuit breaker opens after threshold failures, cools down to HALF_OPEN, and resets on success', () => {
  const breaker = getCircuitBreaker('unit-test-service', { failureThreshold: 2, cooldownMs: 50 });
  const t0 = 1_000_000;
  assert.equal(breaker.canExecute(t0), true);
  breaker.recordFailure(t0);
  assert.equal(breaker.canExecute(t0), true);
  breaker.recordFailure(t0);
  assert.equal(breaker.canExecute(t0 + 10), false);
  assert.equal(breaker.snapshot().state, 'OPEN');

  assert.equal(breaker.canExecute(t0 + 60), true);
  assert.equal(breaker.snapshot().state, 'HALF_OPEN');
  breaker.recordSuccess();
  assert.equal(breaker.snapshot().state, 'CLOSED');
  assert.ok(listCircuitSnapshots().some((s) => s.name === 'unit-test-service'));
});

test('public non-PHI cache returns HIT within TTL and invalidates cleanly', async () => {
  invalidatePublicCache('unit-test:');
  let calls = 0;
  const first = await getPublicCached('unit-test:doctors', 5_000, async () => {
    calls += 1;
    return { count: 42 };
  });
  assert.equal(first.cacheHit, false);
  assert.equal(calls, 1);

  const second = await getPublicCached('unit-test:doctors', 5_000, async () => {
    calls += 1;
    return { count: 99 };
  });
  assert.equal(second.cacheHit, true);
  assert.equal(second.data.count, 42);
  assert.equal(calls, 1);

  invalidatePublicCache('unit-test:');
  const third = await getPublicCached('unit-test:doctors', 5_000, async () => {
    calls += 1;
    return { count: 100 };
  });
  assert.equal(third.cacheHit, false);
  assert.equal(third.data.count, 100);
});

test('RFC 6238 TOTP verifies valid codes inside +-30s skew and rejects invalid codes', () => {
  const secret = 'JBSWY3DPEHPK3PXP';
  const now = 1_760_000_000_000;
  const validCode = generateTotp(secret, now);
  assert.equal(verifyTotpCode(secret, validCode, now), true);
  assert.equal(verifyTotpCode(secret, validCode, now + 29_000), true);
  assert.equal(verifyTotpCode(secret, '000000', now), false);
  assert.equal(verifyTotpCode(secret, 'abc', now), false);
});

test('outbox processor retries failures with backoff and dead-letters after max attempts', async () => {
  const rows = new Map<string, any>([
    [
      'evt_1',
      {
        id: 'evt_1',
        type: 'UNKNOWN_JOB_TYPE',
        payload: {},
        status: 'PENDING',
        attempts: 4,
        availableAt: new Date(0),
        processedAt: null,
        createdAt: new Date(0),
      },
    ],
    [
      'evt_2',
      {
        id: 'evt_2',
        type: 'KNOWLEDGE_REINDEX',
        payload: {},
        status: 'PENDING',
        attempts: 0,
        availableAt: new Date(0),
        processedAt: null,
        createdAt: new Date(0),
      },
    ],
  ]);

  const fakeDb = {
    outboxEvent: {
      findMany: async ({ where }: any) =>
        [...rows.values()].filter((r) => r.status === where.status && r.availableAt <= where.availableAt.lte),
      updateMany: async ({ where, data }: any) => {
        const row = rows.get(where.id);
        if (!row || row.status !== where.status) return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      },
      update: async ({ where, data }: any) => {
        const row = rows.get(where.id);
        Object.assign(row, data);
        return row;
      },
    },
  };

  const summary = await processDueOutboxEvents(fakeDb, { now: new Date(10_000) });
  assert.equal(summary.scanned, 2);
  assert.equal(summary.processed, 1);
  assert.equal(summary.deadLettered, 1);
  assert.equal(rows.get('evt_1').status, 'DEAD_LETTER');
  assert.equal(rows.get('evt_2').status, 'PROCESSED');
});

test(
  'PostgreSQL distributed rate limiter and idempotency key enforce limits, replay, and conflict detection cleanly',
  { skip: !process.env.NABD_DATABASE_URL },
  async () => {
    const testKey = `test-rl-${Date.now()}`;
    const req1 = await enforceRateLimit({ key: testKey, limit: 2, windowMs: 60_000 });
    assert.equal(req1.mode, 'postgres');
    assert.equal(req1.count, 1);

    const req2 = await enforceRateLimit({ key: testKey, limit: 2, windowMs: 60_000 });
    assert.equal(req2.count, 2);

    await assert.rejects(
      () => enforceRateLimit({ key: testKey, limit: 2, windowMs: 60_000 }),
      (err: any) => err?.status === 429 && err?.code === 'RATE_LIMITED',
    );
    await prisma.rateLimitBucket.delete({ where: { key: testKey } }).catch(() => null);

    const idemHeader = `idem-${Date.now()}`;
    let execCount = 0;
    const req = new Request('http://localhost/test', {
      method: 'POST',
      headers: { 'idempotency-key': idemHeader },
    });

    const first = await withIdempotency(
      req,
      { endpoint: 'POST:/test', payload: { amount: 100 } },
      async () => {
        execCount += 1;
        return { receipt: 'R-1' };
      },
    );
    assert.equal(first.replayed, false);
    assert.equal(first.data.receipt, 'R-1');

    const replay = await withIdempotency(
      req,
      { endpoint: 'POST:/test', payload: { amount: 100 } },
      async () => {
        execCount += 1;
        return { receipt: 'R-2' };
      },
    );
    assert.equal(replay.replayed, true);
    assert.equal(replay.data.receipt, 'R-1');
    assert.equal(execCount, 1);

    await assert.rejects(
      () =>
        withIdempotency(
          req,
          { endpoint: 'POST:/test', payload: { amount: 200 } },
          async () => ({ receipt: 'R-3' }),
        ),
      (err: any) => err?.status === 409 && err?.code === 'IDEMPOTENCY_CONFLICT',
    );

    await prisma.idempotencyKey.deleteMany({ where: { key: `POST:/test:anon:${idemHeader}` } }).catch(() => null);
  },
);
