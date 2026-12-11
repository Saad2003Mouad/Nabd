import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok } from '@/lib/http';

const cancellable = new Set(['PENDING', 'CONFIRMED', 'CHECKED_IN']);

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذا الحساب ليس حساب مريض');
    const { id } = await params;

    const body = (await request.json().catch(() => ({}))) as { reason?: unknown };
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) : null;

    const appointment = await prisma.appointment.findFirst({
      where: { id, organizationPatient: { patientProfileId: user.patientProfileId } },
      select: { id: true, organizationId: true, status: true, startAt: true, reference: true },
    });
    if (!appointment) return fail(404, 'NOT_FOUND', 'الموعد غير موجود');
    if (!cancellable.has(appointment.status)) {
      return fail(409, 'NOT_CANCELLABLE', 'لا يمكن إلغاء هذا الموعد في حالته الحالية');
    }

    const updated = await prisma.appointment.update({
      where: { id: appointment.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancellationReason: reason,
      },
    });

    await writeAudit({
      organizationId: appointment.organizationId,
      actorUserId: user.id,
      action: 'appointment.cancelled',
      entity: 'Appointment',
      entityId: appointment.id,
      metadata: { reference: appointment.reference, reason },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ id: updated.id, status: updated.status });
  } catch (error) {
    return handleError(error);
  }
}
