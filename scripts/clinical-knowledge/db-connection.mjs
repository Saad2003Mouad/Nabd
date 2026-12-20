// Shared Prisma connection options for clinical-knowledge maintenance scripts.
// Supabase's pooler can take several seconds to establish a cold connection;
// Prisma's default connect timeout is shorter than that on this project, so the
// scripts prefer NABD_DIRECT_URL when present and set explicit timeouts.

export function clinicalDatabaseUrl(env = process.env) {
  const raw = env.NABD_DIRECT_URL?.trim() || env.NABD_DATABASE_URL?.trim();
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (!url.searchParams.has('connect_timeout')) url.searchParams.set('connect_timeout', '30');
    if (!url.searchParams.has('pool_timeout')) url.searchParams.set('pool_timeout', '60');
    return url.toString();
  } catch {
    return raw;
  }
}

export function clinicalPrismaOptions(env = process.env) {
  const url = clinicalDatabaseUrl(env);
  return {
    log: ['warn', 'error'],
    ...(url ? { datasources: { db: { url } } } : {}),
  };
}
