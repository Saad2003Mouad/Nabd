import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  action: z.enum(['APPROVE', 'REVOKE']),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const tenant = await getTenantContext(request, 'org:write');
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const availability = await prisma.doctorAvailability.findFirst({
      where: { id, organizationId: tenant.organizationId, isActive: true },
      select: {
        id: true,
        doctorProfileId: true,
        branchId: true,
        organizationId: true,
        isApproved: true,
      },
    });
    if (!availability) return fail(404, 'NOT_FOUND', 'وقت العمل غير موجود');
    if (!availability.branchId) return fail(422, 'BRANCH_REQUIRED', 'وقت العمل يجب أن يرتبط بفرع محدد');

    if (input.action === 'APPROVE') {
      const organization = await prisma.organization.findUnique({
        where: { id: tenant.organizationId },
        select: { status: true },
      });
      if (!organization || organization.status !== 'APPROVED') {
        return fail(422, 'ORGANIZATION_NOT_APPROVED', 'لا يمكن اعتماد الجدول قبل اعتماد المؤسسة');
      }
      const affiliation = await prisma.doctorOrganization.findFirst({
        where: {
          doctorProfileId: availability.doctorProfileId,
          organizationId: tenant.organizationId,
          branchId: availability.branchId,
          status: 'ACTIVE',
        },
        select: { id: true },
      });
      if (!affiliation) {
        return fail(422, 'DOCTOR_NOT_IN_BRANCH', 'الطبيب غير مرتبط بهذا الفرع بشكل مفعّل');
      }
    }

    const updated = await prisma.doctorAvailability.update({
      where: { id: availability.id },
      data:
        input.action === 'APPROVE'
          ? { isApproved: true, approvedById: tenant.user.id, approvedAt: new Date() }
          : { isApproved: false, approvedById: null, approvedAt: null },
    });

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action: input.action === 'APPROVE' ? 'availability.approved' : 'availability.revoked',
      entity: 'DoctorAvailability',
      entityId: availability.id,
      metadata: { from: availability.isApproved, to: updated.isApproved },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ id: updated.id, isApproved: updated.isApproved, approvedAt: updated.approvedAt });
  } catch (error) {
    return handleError(error);
  }
}
