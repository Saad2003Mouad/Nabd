import { listOrganizations } from '@nabd/core';
import { handleError, ok } from '@/lib/http';
import { CDN_PUBLIC_CACHE_HEADERS, getPublicCached } from '@/lib/cache';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const page = Math.max(1, Number(url.searchParams.get('page') || 1) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(url.searchParams.get('pageSize') || 12) || 12));
    const params = {
      q: url.searchParams.get('q') || undefined,
      type: url.searchParams.get('type') || undefined,
      countryCode: url.searchParams.get('countryCode') || undefined,
      city: url.searchParams.get('city') || undefined,
      page,
      pageSize,
    };
    const cacheKey = `public:orgs:${JSON.stringify(params)}`;
    const { data, cacheHit } = await getPublicCached(cacheKey, 60_000, () => listOrganizations(params));
    return ok(data, {
      headers: {
        ...CDN_PUBLIC_CACHE_HEADERS,
        'x-cache': cacheHit ? 'HIT' : 'MISS',
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
