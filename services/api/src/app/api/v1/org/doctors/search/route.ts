import { prisma } from '@nabd/db';
import { getTenantContext } from '@nabd/auth';
import { handleError, ok } from '@/lib/http';

/**
 * Search existing NABD doctor profiles for invitation. Only professional
 * directory fields are returned (no contact details); invitations require the
 * doctor's own consent before an affiliation becomes active.
 */
export async function GET(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'org:read');
    const url = new URL(request.url);
    const q = url.searchParams.get('q')?.trim() ?? '';
    if (q.length > 0 && q.length < 2) {
      return ok({ items: [] });
    }

    const doctors = await prisma.doctorProfile.findMany({
      where: {
        ...(q
          ? {
              OR: [
                { user: { name: { contains: q, mode: 'insensitive' } } },
                { licenseNumber: { contains: q, mode: 'insensitive' } },
                { specialties: { has: q } },
                { specialties: { hasSome: [q] } },
              ],
            }
          : {}),
        organizations: {
          none: {
            organizationId: tenant.organizationId,
            status: { in: ['REQUESTED', 'INVITED', 'PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED'] },
          },
        },
      },
      orderBy: [{ verificationStatus: 'desc' }, { createdAt: 'desc' }],
      take: 15,
      select: {
        id: true,
        specialties: true,
        yearsOfExperience: true,
        verificationStatus: true,
        licenseNumber: true,
        user: { select: { name: true } },
      },
    });

    return ok({
      items: doctors.map((doctor) => ({
        id: doctor.id,
        name: doctor.user.name,
        specialties: doctor.specialties,
        yearsOfExperience: doctor.yearsOfExperience,
        verificationStatus: doctor.verificationStatus,
      })),
    });
  } catch (error) {
    return handleError(error);
  }
}
