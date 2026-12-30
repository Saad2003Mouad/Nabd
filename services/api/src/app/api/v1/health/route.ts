import { prisma } from '@nabd/db';
import { ok } from '@/lib/http';
import { activeDistributedRateLimitMode } from '@/lib/distributed-rate-limit';
import { listCircuitSnapshots } from '@/lib/circuit-breaker';
import { timingHeader } from '@/lib/observability';

function hasStorageConfiguration() {
  if (process.env.NABD_STORAGE_PROVIDER?.trim().toLowerCase() !== 'supabase' ||
    !process.env.NABD_SUPABASE_SECRET_KEY?.trim() || !process.env.NABD_SUPABASE_URL?.trim()) return false;
  try {
    const url = new URL(process.env.NABD_SUPABASE_URL.trim());
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export async function GET() {
  const startedAt = Date.now();
  let database = 'down';
  let dbLatencyMs: number | null = null;
  let outboxPending = 0;

  try {
    const dbStart = Date.now();
    await prisma.$queryRaw`select 1`;
    dbLatencyMs = Date.now() - dbStart;
    database = 'up';
    outboxPending = await prisma.outboxEvent.count({ where: { status: 'PENDING' } }).catch(() => 0);
  } catch {
    database = 'down';
  }

  return ok(
    {
      status: database === 'up' ? 'ok' : 'degraded',
      service: 'nabd-api',
      version: '0.1.0',
      time: new Date().toISOString(),
      database,
      dbLatencyMs,
      distributedRateLimitMode: activeDistributedRateLimitMode(),
      outboxPending,
      circuitBreakers: listCircuitSnapshots(),
      features: {
        ai: process.env.NABD_FEATURE_AI === 'true',
        secureStorage: hasStorageConfiguration(),
        payments: false,
      },
    },
    { headers: { 'server-timing': timingHeader('health', startedAt) } },
  );
}
