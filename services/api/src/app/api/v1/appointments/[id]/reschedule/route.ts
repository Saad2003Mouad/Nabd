import { prisma } from '@nabd/db';
import { rescheduleAppointmentSchema } from '@nabd/contracts';
import { requireSession } from '@nabd/auth';
import { rescheduleAppointment, writeAudit, type RescheduleActor } from '@nabd/core';
import { bookingErrorResponse } from '@/lib/booking-errors';
import { clientIp, enforceRateLimit, fail, handleError, ok, readJson } from '@/lib/http';

function hasAppointmentsWrite(permissions: string[]) {
  return permissions.some(
    (granted) =>
      granted === '*' ||
      granted === 'appointments:write' ||
      granted === 'appointments:*' ||
      (granted.endsWith(':*') && 'appointments:write'.startsWith(granted.slice(0, -1))),
  );
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    await enforceRateLimit({ key: `reschedule:user:${user.id}`, limit: 20, windowMs: 60 * 60_000 });
    const input = rescheduleAppointmentSchema.parse(await readJson(request));

    const appointment = await prisma.appointment.findUnique({
      where: { id },
      select: {
        id: true,
        organizationId: true,
        doctorProfileId: true,
        organizationPatient: { select: { patientProfileId: true } },
      },
    });
    if (!appointment) return fail(404, 'NOT_FOUND', 'الموعد غير موجود');

    let actor: RescheduleActor | null = null;
    const orgMembership = user.memberships.find(
      (membership) =>
        membership.organizationId === appointment.organizationId &&
        hasAppointmentsWrite(membership.permissions),
    );
    if (orgMembership) {
      actor = { kind: 'ORG', userId: user.id, organizationId: appointment.organizationId };
    } else if (user.doctorProfileId && appointment.doctorProfileId === user.doctorProfileId) {
      actor = { kind: 'DOCTOR', userId: user.id, doctorProfileId: user.doctorProfileId };
    } else if (
      user.patientProfileId &&
      appointment.organizationPatient.patientProfileId === user.patientProfileId
    ) {
      actor = { kind: 'PATIENT', userId: user.id, patientProfileId: user.patientProfileId };
    }
    if (!actor) return fail(403, 'FORBIDDEN', 'لا تملك صلاحية إعادة جدولة هذا الموعد');

    const startAt = new Date(input.startAt);
    if (startAt.getTime() > Date.now() + 120 * 24 * 60 * 60_000) {
      return fail(422, 'TOO_FAR', 'لا يمكن الحجز قبل أكثر من 120 يومًا');
    }

    try {
      const rescheduled = await rescheduleAppointment({
        appointmentId: id,
        startAt: input.startAt,
        branchId: input.branchId,
        serviceId: input.serviceId,
        reason: input.reason,
        actor,
      });

      await writeAudit({
        organizationId: rescheduled.organizationId,
        actorUserId: user.id,
        action: 'appointment.rescheduled',
        entity: 'Appointment',
        entityId: rescheduled.id,
        metadata: {
          previousAppointmentId: id,
          reference: rescheduled.reference,
          startAt: rescheduled.startAt.toISOString(),
          branchId: rescheduled.branchId,
          serviceId: rescheduled.serviceId,
        },
        ip: clientIp(request),
        userAgent: request.headers.get('user-agent'),
      });

      return ok(rescheduled, { status: 201 });
    } catch (error) {
      const mapped = bookingErrorResponse(error);
      if (mapped) return mapped;
      throw error;
    }
  } catch (error) {
    return handleError(error);
  }
}
