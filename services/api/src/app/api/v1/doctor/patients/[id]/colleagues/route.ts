import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { handleError, ok } from '@/lib/http';
import { requireDoctorPatientPractice } from '@/lib/clinical';

/**
 * Lists active colleagues in the patient's organization who can be invited to
 * an internal case discussion. Only names, titles, and role keys are exposed.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    const practice = await requireDoctorPatientPractice(user, id);

    const memberships = await prisma.membership.findMany({
      where: {
        organizationId: practice.organizationId,
        status: 'ACTIVE',
        userId: { not: user.id },
        user: { status: 'ACTIVE' },
      },
      orderBy: { user: { name: 'asc' } },
      take: 200,
      select: {
        id: true,
        title: true,
        userId: true,
        user: {
          select: {
            name: true,
            doctorProfile: { select: { id: true, specialties: true } },
          },
        },
        roles: { select: { role: { select: { key: true, name: true } } } },
      },
    });

    return ok({
      items: memberships.map((membership) => ({
        userId: membership.userId,
        name: membership.user.name,
        title: membership.title,
        isDoctor: Boolean(membership.user.doctorProfile),
        specialties: membership.user.doctorProfile?.specialties ?? [],
        roles: membership.roles.map((item) => ({
          key: item.role.key,
          name: item.role.name,
        })),
      })),
    });
  } catch (error) {
    return handleError(error);
  }
}
