import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok } from '@/lib/http';

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'هذا الحساب ليس حساب طبيب');
    const { id } = await params;

    const availability = await prisma.doctorAvailability.findFirst({
      where: { id, doctorProfileId: user.doctorProfileId },
      select: { id: true, organizationId: true },
    });
    if (!availability) return fail(404, 'NOT_FOUND', 'وقت العمل غير موجود');

    await prisma.doctorAvailability.delete({ where: { id: availability.id } });
    await writeAudit({
      organizationId: availability.organizationId,
      actorUserId: user.id,
      action: 'availability.deleted',
      entity: 'DoctorAvailability',
      entityId: availability.id,
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });
    return ok({ deleted: true });
  } catch (error) {
    return handleError(error);
  }
}
