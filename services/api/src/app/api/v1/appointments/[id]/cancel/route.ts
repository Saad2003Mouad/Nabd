import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { writeAudit, zonedDateKey } from '@nabd/core';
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
      select: { id: true, organizationId: true, branchId: true, doctorProfileId: true, status: true, startAt: true, reference: true, organization: { select: { timezone: true } } },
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

    if (appointment.startAt > new Date()) {
      const date = zonedDateKey(appointment.startAt, appointment.organization.timezone);
      const waiting = await prisma.appointmentWaitlist.findMany({
        where: { organizationId: appointment.organizationId, doctorProfileId: appointment.doctorProfileId, preferredDate: date, status: 'WAITING', OR: [{ branchId: appointment.branchId }, { branchId: null }] },
        orderBy: { createdAt: 'asc' }, take: 20, select: { id: true, patientProfile: { select: { user: { select: { id: true, locale: true } } } } },
      });
      if (waiting.length) {
        const now = new Date();
        await prisma.$transaction([
          prisma.appointmentWaitlist.updateMany({ where: { id: { in: waiting.map((item) => item.id) }, status: 'WAITING' }, data: { status: 'NOTIFIED', notifiedAt: now } }),
          prisma.notification.createMany({ data: waiting.map((item) => { const ar = item.patientProfile.user.locale === 'ar'; return { userId: item.patientProfile.user.id, organizationId: appointment.organizationId, type: 'WAITLIST_SLOT_OPENED', title: ar ? 'توفر موعد في قائمة الانتظار' : 'A matching appointment slot opened', body: ar ? 'توفر موعد مطابق للطبيب والموقع في قائمة انتظارك. افتح الحجز للتحقق من الأوقات المتاحة الآن.' : 'A slot opened for the doctor and location on your waitlist. Open booking to check current availability.', data: { href: '/patient/book' } }; }) }),
        ]);
      }
    }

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
