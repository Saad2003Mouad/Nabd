import { ok } from '@/lib/http';

export const dynamic = 'force-dynamic';

/**
 * The API deployment has no web UI. Returning a small JSON document at the
 * root makes that explicit instead of showing a bare 404.
 */
export function GET() {
  return ok({
    service: 'nabd-api',
    message: 'NABD API is running. This deployment serves JSON endpoints only.',
    health: '/api/v1/health',
    aiStatus: '/api/v1/ai/status',
  });
}
