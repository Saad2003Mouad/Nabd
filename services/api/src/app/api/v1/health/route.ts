import { prisma } from '@nabd/db';
import { ok } from '@/lib/http';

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
      secureStorage: hasStorageConfiguration(),
      payments: false,
    },
  });
}
