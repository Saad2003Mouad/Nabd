import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok } from '@/lib/http';

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'هذا الحساب ليس حساب طبيب');
    const { id } = await params;

    const leave = await prisma.doctorLeave.findFirst({
      where: { id, doctorProfileId: user.doctorProfileId },
      select: { id: true, status: true },
    });
    if (!leave) return fail(404, 'NOT_FOUND', 'الإجازة غير موجودة');

    const updated = await prisma.doctorLeave.update({
      where: { id: leave.id },
      data: { status: 'CANCELLED' },
    });

    await writeAudit({
      actorUserId: user.id,
      action: 'doctor.leave.cancelled',
      entity: 'DoctorLeave',
      entityId: leave.id,
      metadata: { previousStatus: leave.status },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
