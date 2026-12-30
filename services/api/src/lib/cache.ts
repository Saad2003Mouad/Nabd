type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

const MAX_CACHE_ENTRIES = 500;
const memoryCache = new Map<string, CacheEntry<unknown>>();

/**
 * Process-local bounded TTL cache ONLY for non-PHI public catalog data
 * (doctor directory listings, organization directory, approved public pricing).
 * PHI / patient records must NEVER pass through shared caches.
 */
export async function getPublicCached<T>(
  key: string,
  ttlMs: number,
  compute: () => Promise<T>,
): Promise<{ data: T; cacheHit: boolean }> {
  const now = Date.now();
  const existing = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (existing && existing.expiresAt > now) {
    return { data: existing.value, cacheHit: true };
  }

  const value = await compute();
  if (memoryCache.size >= MAX_CACHE_ENTRIES) {
    for (const [k, entry] of memoryCache) {
      if (entry.expiresAt <= now) memoryCache.delete(k);
    }
    if (memoryCache.size >= MAX_CACHE_ENTRIES) {
      const firstKey = memoryCache.keys().next().value;
      if (firstKey) memoryCache.delete(firstKey);
    }
  }
  memoryCache.set(key, { value, expiresAt: now + ttlMs });
  return { data: value, cacheHit: false };
}

export function invalidatePublicCache(prefix?: string) {
  if (!prefix) {
    memoryCache.clear();
    return;
  }
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) memoryCache.delete(key);
  }
}

export const CDN_PUBLIC_CACHE_HEADERS = {
  'cache-control': 'public, s-maxage=60, stale-while-revalidate=300',
} as const;
