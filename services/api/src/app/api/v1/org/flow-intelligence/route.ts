import { prisma } from '@nabd/db';
import { getTenantContext } from '@nabd/auth';
import { loadHospitalFlow, zonedDateKey, zonedDayRange } from '@nabd/core';
import { handleError, ok } from '@/lib/http';

/**
 * Operational flow intelligence for one organization. This endpoint reads
 * appointment, queue, documentation, laboratory, and imaging timestamps — not
 * clinical notes — and is gated by the reports permission.
 */
export async function GET(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'reports:read');
    const organization = await prisma.organization.findUniqueOrThrow({
      where: { id: tenant.organizationId },
      select: { id: true, name: true, timezone: true },
    });
    const now = new Date();
    const dateKey = zonedDateKey(now, organization.timezone);
    const { start, end } = zonedDayRange(dateKey, organization.timezone);
    const snapshot = await loadHospitalFlow(organization.id, {
      dateKey,
      dayStart: start,
      dayEnd: end,
      timeZone: organization.timezone,
      now,
    });
    return ok({ organization, snapshot });
  } catch (error) {
    return handleError(error);
  }
}
