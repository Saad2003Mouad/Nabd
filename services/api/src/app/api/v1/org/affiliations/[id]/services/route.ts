import { prisma } from '@nabd/db';
import { affiliationServicesSchema } from '@nabd/contracts';
import { getTenantContext } from '@nabd/auth';
import { setAffiliationServices, writeAudit } from '@nabd/core';
import { bookingErrorResponse } from '@/lib/booking-errors';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const tenant = await getTenantContext(request, 'org:write');
    const { id } = await params;
    const input = affiliationServicesSchema.parse(await readJson(request));

    const affiliation = await prisma.doctorOrganization.findFirst({
      where: { id, organizationId: tenant.organizationId },
      select: { id: true, status: true },
    });
    if (!affiliation) return fail(404, 'NOT_FOUND', 'الارتباط غير موجود');
    if (affiliation.status !== 'ACTIVE') {
      return fail(409, 'AFFILIATION_NOT_ACTIVE', 'يمكن تحديد الخدمات المصرح بها فقط للارتباط المفعّل');
    }

    try {
      const services = await setAffiliationServices({
        organizationId: tenant.organizationId,
        affiliationId: affiliation.id,
        serviceIds: input.serviceIds,
      });

      await writeAudit({
        organizationId: tenant.organizationId,
        actorUserId: tenant.user.id,
        action: 'affiliation.services_updated',
        entity: 'DoctorOrganization',
        entityId: affiliation.id,
        metadata: { serviceIds: input.serviceIds },
        ip: clientIp(request),
        userAgent: request.headers.get('user-agent'),
      });

      return ok({ items: services });
    } catch (error) {
      const mapped = bookingErrorResponse(error);
      if (mapped) return mapped;
      throw error;
    }
  } catch (error) {
    return handleError(error);
  }
}
