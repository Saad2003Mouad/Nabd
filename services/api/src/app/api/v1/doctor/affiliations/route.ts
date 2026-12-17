import { prisma } from '@nabd/db';
import { affiliationRequestSchema } from '@nabd/contracts';
import { requireSession } from '@nabd/auth';
import { requestAffiliationAsDoctor, writeAudit } from '@nabd/core';
import { bookingErrorResponse } from '@/lib/booking-errors';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'هذا الحساب ليس حساب طبيب');

    const affiliations = await prisma.doctorOrganization.findMany({
      where: { doctorProfileId: user.doctorProfileId },
      orderBy: { createdAt: 'desc' },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            type: true,
            city: true,
            status: true,
            isPublished: true,
            timezone: true,
            branches: {
              where: { isActive: true },
              orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }],
              select: { id: true, name: true, city: true, address: true },
            },
          },
        },
        branch: { select: { id: true, name: true, city: true, address: true } },
        authorizedServices: {
          where: { isActive: true },
          include: {
            service: {
              select: {
                id: true,
                code: true,
                name: true,
                durationMinutes: true,
                price: true,
                currency: true,
                isActive: true,
                isBookable: true,
              },
            },
          },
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
    const user = await requireSession(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'هذا الحساب ليس حساب طبيب');
    const input = affiliationRequestSchema.parse(await readJson(request));

    try {
      const affiliation = await requestAffiliationAsDoctor({
        doctorProfileId: user.doctorProfileId,
        userId: user.id,
        organizationId: input.organizationId,
        branchId: input.branchId,
        employmentType: input.employmentType,
        message: input.message,
      });

      await writeAudit({
        organizationId: affiliation.organizationId,
        actorUserId: user.id,
        action: 'affiliation.requested',
        entity: 'DoctorOrganization',
        entityId: affiliation.id,
        metadata: { branchId: affiliation.branchId, status: affiliation.status },
        ip: clientIp(request),
        userAgent: request.headers.get('user-agent'),
      });

      return ok(affiliation, { status: 201 });
    } catch (error) {
      const mapped = bookingErrorResponse(error);
      if (mapped) return mapped;
      throw error;
    }
  } catch (error) {
    return handleError(error);
  }
}
