import { getTenantContext } from '@nabd/auth';
import { loadQualitySafety } from '@nabd/core';
import { handleError, ok } from '@/lib/http';

/**
 * Process quality and safety indicators for one organization. Access requires
 * clinical read permission because the gap list can include patient names and
 * file numbers. The response is generated from recorded NABD activity only.
 */
export async function GET(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'clinical:read');
    const url = new URL(request.url);
    const requested = Number(url.searchParams.get('days') || 30);
    const periodDays = [7, 30, 90, 365].includes(requested) ? requested : 30;
    const snapshot = await loadQualitySafety(tenant.organizationId, periodDays);
    return ok({ snapshot });
  } catch (error) {
    return handleError(error);
  }
}
