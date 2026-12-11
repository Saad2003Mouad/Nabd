import { prisma } from '@nabd/db';
import { ok } from '@/lib/http';

export async function GET() {
  let database = 'down';
  try {
    await prisma.$queryRaw`select 1`;
    database = 'up';
  } catch {
    database = 'down';
  }

  return ok({
    status: database === 'up' ? 'ok' : 'degraded',
    service: 'nabd-api',
    version: '0.1.0',
    time: new Date().toISOString(),
    database,
    features: {
      ai: process.env.NABD_FEATURE_AI === 'true',
      secureStorage: Boolean(process.env.NABD_SUPABASE_SECRET_KEY?.trim()),
      payments: false,
    },
  });
}
