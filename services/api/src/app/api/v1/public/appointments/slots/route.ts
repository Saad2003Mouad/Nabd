import { prisma } from '@nabd/db';
import { getAvailableSlots } from '@nabd/core';
import { fail, handleError, ok } from '@/lib/http';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const organizationId = url.searchParams.get('organizationId');
    const doctorProfileId = url.searchParams.get('doctorProfileId');
    const date = url.searchParams.get('date');
    const serviceId = url.searchParams.get('serviceId');
    if (!organizationId || !doctorProfileId || !date) {
      return fail(400, 'MISSING_PARAMS', 'organizationId وdoctorProfileId والتاريخ مطلوبة');
    }

    let duration = 30;
    if (serviceId) {
      const service = await prisma.organizationService.findFirst({
        where: { id: serviceId, organizationId, isActive: true },
        select: { durationMinutes: true },
      });
      if (!service) return fail(404, 'SERVICE_NOT_FOUND', 'الخدمة غير متوفرة');
      duration = service.durationMinutes;
    }

    const slots = await getAvailableSlots({ organizationId, doctorProfileId, date, serviceDurationMinutes: duration });
    return ok({ date, slots });
  } catch (error) {
    return handleError(error);
  }
}
