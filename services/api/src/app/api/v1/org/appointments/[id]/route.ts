import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  status: z.enum(['CONFIRMED', 'CHECKED_IN', 'CANCELLED', 'NO_SHOW']),
  notes: z.string().trim().max(2000).optional(),
});

const allowed: Record<string, string[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['CANCELLED', 'NO_SHOW'],
  IN_PROGRESS: [],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
  RESCHEDULED: [],
};

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const tenant = await getTenantContext(request, 'appointments:write');
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const appointment = await prisma.appointment.findFirst({
      where: { id, organizationId: tenant.organizationId },
      select: { id: true, status: true, reference: true },
    });
    if (!appointment) return fail(404, 'NOT_FOUND', 'الموعد غير موجود في هذه المؤسسة');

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
        doctorProfile: { include: { user: { select: { name: true } } } },
        service: { select: { name: true } },
        branch: { select: { name: true } },
      },
    });

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action: 'appointment.status_changed',
      entity: 'Appointment',
      entityId: appointment.id,
      metadata: { from: appointment.status, to: input.status, reference: appointment.reference, channel: 'organization' },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
