import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok } from '@/lib/http';

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذا الحساب ليس حساب مريض');
    const { id } = await params;
    const entry = await prisma.appointmentWaitlist.findFirst({ where: { id, patientProfileId: user.patientProfileId, status: { in: ['WAITING', 'NOTIFIED'] } }, select: { id: true, organizationId: true } });
    if (!entry) return fail(404, 'NOT_FOUND', 'طلب قائمة الانتظار غير موجود');
    await prisma.appointmentWaitlist.update({ where: { id: entry.id }, data: { status: 'CANCELLED' } });
    await writeAudit({ actorUserId: user.id, organizationId: entry.organizationId, action: 'appointment.waitlist.cancelled', entity: 'AppointmentWaitlist', entityId: entry.id, ip: clientIp(request), userAgent: request.headers.get('user-agent') });
    return ok({ id: entry.id, status: 'CANCELLED' });
  } catch (error) { return handleError(error); }
}
