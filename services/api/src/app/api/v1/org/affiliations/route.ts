import { prisma } from '@nabd/db';
import { affiliationInviteSchema } from '@nabd/contracts';
import { getTenantContext } from '@nabd/auth';
import { inviteDoctorToOrganization, writeAudit } from '@nabd/core';
import { bookingErrorResponse } from '@/lib/booking-errors';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

export async function GET(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'org:read');
    const affiliations = await prisma.doctorOrganization.findMany({
      where: { organizationId: tenant.organizationId },
      orderBy: { createdAt: 'desc' },
      include: {
        doctorProfile: {
          include: {
            user: { select: { id: true, name: true, email: true, phone: true } },
          },
        },
        branch: { select: { id: true, name: true, city: true } },
        authorizedServices: {
          where: { isActive: true },
          include: { service: { select: { id: true, code: true, name: true, durationMinutes: true, isActive: true, isBookable: true } } },
        },
      },
    });
    return ok({ items: affiliations });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'org:write');
    const input = affiliationInviteSchema.parse(await readJson(request));

    const organization = await prisma.organization.findUnique({
      where: { id: tenant.organizationId },
      select: { status: true, name: true },
    });
    if (!organization || organization.status !== 'APPROVED') {
      return fail(422, 'ORGANIZATION_NOT_APPROVED', 'يجب اعتماد المؤسسة أولًا قبل دعوة الأطباء');
    }

    try {
      const invitation = await inviteDoctorToOrganization({
        organizationId: tenant.organizationId,
        actorUserId: tenant.user.id,
        doctorProfileId: input.doctorProfileId,
        branchId: input.branchId,
        employmentType: input.employmentType,
        message: input.message,
        serviceIds: input.serviceIds,
      });

      await writeAudit({
        organizationId: tenant.organizationId,
        actorUserId: tenant.user.id,
        action: 'affiliation.invited',
        entity: 'DoctorOrganization',
        entityId: invitation.id,
        metadata: { doctorProfileId: input.doctorProfileId, branchId: input.branchId },
        ip: clientIp(request),
        userAgent: request.headers.get('user-agent'),
      });

      return ok(invitation, { status: 201 });
    } catch (error) {
      const mapped = bookingErrorResponse(error);
      if (mapped) return mapped;
      throw error;
    }
  } catch (error) {
    return handleError(error);
  }
}
