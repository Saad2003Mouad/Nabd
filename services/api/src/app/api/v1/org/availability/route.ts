import { prisma } from '@nabd/db';
import { getTenantContext } from '@nabd/auth';
import { handleError, ok } from '@/lib/http';

export async function GET(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'org:read');
    const availability = await prisma.doctorAvailability.findMany({
      where: { organizationId: tenant.organizationId, isActive: true },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      include: {
        doctorProfile: { include: { user: { select: { name: true } } } },
        branch: { select: { id: true, name: true, city: true } },
      },
    });
    return ok({ items: availability });
  } catch (error) {
    return handleError(error);
  }
}
