import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requireSession } from '@nabd/auth';
import { findOverlappingAvailability, writeAudit } from '@nabd/core';
import { bookingErrorResponse } from '@/lib/booking-errors';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'صيغة الوقت يجب أن تكون HH:MM');

const schema = z.object({
  organizationId: z.string().min(1),
  branchId: z.string().min(1),
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: time,
  endTime: time,
  slotDurationMinutes: z.number().int().min(10).max(120).default(30),
  appointmentType: z.enum(['IN_PERSON', 'TELEMEDICINE']).default('IN_PERSON'),
});

export async function POST(request: Request) {
  try {
    const user = await requireSession(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'هذا الحساب ليس حساب طبيب');
    const input = schema.parse(await readJson(request));
    if (input.startTime >= input.endTime) return fail(422, 'INVALID_WINDOW', 'وقت البداية يجب أن يسبق وقت النهاية');

    const practice = await prisma.doctorOrganization.findFirst({
      where: {
        doctorProfileId: user.doctorProfileId,
        organizationId: input.organizationId,
        branchId: input.branchId,
        status: 'ACTIVE',
        branch: { isActive: true },
        organization: { status: 'APPROVED' },
      },
      select: { id: true, branchId: true },
    });
    if (!practice) return fail(403, 'DOCTOR_NOT_IN_BRANCH', 'الطبيب غير مرتبط بهذا الفرع بشكل مفعّل');

    // Global calendar: a doctor may not hold overlapping working windows in
    // two locations (or even two services) on the same weekday.
    const overlap = await findOverlappingAvailability({
      doctorProfileId: user.doctorProfileId,
      dayOfWeek: input.dayOfWeek,
      startTime: input.startTime,
      endTime: input.endTime,
    });
    if (overlap) {
      const label = [overlap.organization?.name, overlap.branch?.name].filter(Boolean).join(' · ');
      return fail(
        409,
        'SCHEDULE_OVERLAP',
        `يوجد تداخل في أوقات العمل مع جدول آخر للطبيب${label ? ` (${label})` : ''} في نفس اليوم`,
      );
    }

    const availability = await prisma.doctorAvailability.create({
      data: {
        doctorProfileId: user.doctorProfileId,
        organizationId: input.organizationId,
        branchId: input.branchId,
        dayOfWeek: input.dayOfWeek,
        startTime: input.startTime,
        endTime: input.endTime,
        slotDurationMinutes: input.slotDurationMinutes,
        appointmentType: input.appointmentType,
        isActive: true,
        isApproved: false,
      },
    });

    await writeAudit({
      organizationId: input.organizationId,
      actorUserId: user.id,
      action: 'availability.created',
      entity: 'DoctorAvailability',
      entityId: availability.id,
      metadata: {
        dayOfWeek: input.dayOfWeek,
        startTime: input.startTime,
        endTime: input.endTime,
        branchId: input.branchId,
        pendingApproval: true,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(availability, { status: 201 });
  } catch (error) {
    return bookingErrorResponse(error) ?? handleError(error);
  }
}
