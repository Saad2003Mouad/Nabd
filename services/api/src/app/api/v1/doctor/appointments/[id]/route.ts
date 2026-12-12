import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  status: z.enum(['CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW']),
  notes: z.string().trim().max(2000).optional(),
});

const allowed: Record<string, string[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED', 'NO_SHOW'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['IN_PROGRESS', 'CANCELLED', 'NO_SHOW'],
  IN_PROGRESS: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
  RESCHEDULED: [],
};

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'هذا الحساب ليس حساب طبيب');
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const appointment = await prisma.appointment.findFirst({
      where: { id, doctorProfileId: user.doctorProfileId },
      select: { id: true, status: true, organizationId: true, reference: true },
    });
    if (!appointment) return fail(404, 'NOT_FOUND', 'الموعد غير موجود');

    if (appointment.status !== input.status && !allowed[appointment.status]?.includes(input.status)) {
      return fail(409, 'INVALID_TRANSITION', 'لا يمكن الانتقال إلى هذه الحالة من الحالة الحالية');
    }

    const updated = await prisma.appointment.update({
      where: { id: appointment.id },
      data: {
        status: input.status,
        ...(input.notes ? { notes: input.notes } : {}),
        ...(input.status === 'CANCELLED' ? { cancelledAt: new Date(), cancellationReason: input.notes } : {}),
      },
      include: {
        organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true } } } } } },
        service: { select: { name: true } },
        branch: { select: { name: true } },
      },
    });

    await writeAudit({
      organizationId: appointment.organizationId,
      actorUserId: user.id,
      action: 'appointment.status_changed',
      entity: 'Appointment',
      entityId: appointment.id,
      metadata: { from: appointment.status, to: input.status, reference: appointment.reference },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
