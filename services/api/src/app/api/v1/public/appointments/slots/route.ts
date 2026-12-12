import { prisma } from '@nabd/db';
import { getAvailableSlots } from '@nabd/core';
import { fail, handleError, ok } from '@/lib/http';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const organizationId = url.searchParams.get('organizationId');
    const branchId = url.searchParams.get('branchId') || undefined;
    const doctorProfileId = url.searchParams.get('doctorProfileId');
    const date = url.searchParams.get('date');
    const serviceId = url.searchParams.get('serviceId');
    if (!organizationId || !doctorProfileId || !date) {
      return fail(400, 'MISSING_PARAMS', 'organizationId وdoctorProfileId والتاريخ مطلوبة');
    }

    const [organization, practice] = await Promise.all([
      prisma.organization.findFirst({
        where: { id: organizationId, status: 'APPROVED' },
        select: { id: true, timezone: true },
      }),
      prisma.doctorOrganization.findFirst({
        where: {
          doctorProfileId,
          organizationId,
          status: 'ACTIVE',
          ...(branchId ? { OR: [{ branchId }, { branchId: null }] } : {}),
        },
        select: { id: true },
      }),
    ]);
    if (!organization) return fail(404, 'ORGANIZATION_NOT_FOUND', 'المؤسسة غير متوفرة');
    if (!practice) return fail(422, 'DOCTOR_NOT_IN_ORGANIZATION', 'الطبيب لا يعمل في هذا الموقع');

    if (branchId) {
      const branch = await prisma.organizationBranch.findFirst({
        where: { id: branchId, organizationId, isActive: true },
        select: { id: true },
      });
      if (!branch) return fail(422, 'BRANCH_NOT_FOUND', 'الفرع غير متوفر');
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

    const result = await getAvailableSlots({
      organizationId,
      branchId,
      doctorProfileId,
      date,
      serviceDurationMinutes: duration,
      timeZone: organization.timezone,
    });
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
