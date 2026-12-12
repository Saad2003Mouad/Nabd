import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'صيغة الوقت يجب أن تكون HH:MM');

const schema = z.object({
  organizationId: z.string().min(1),
  branchId: z.string().min(1).optional(),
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
      where: { doctorProfileId: user.doctorProfileId, organizationId: input.organizationId, status: 'ACTIVE' },
      select: { id: true, branchId: true },
    });
    if (!practice) return fail(403, 'NOT_LINKED', 'الطبيب غير مرتبط بهذه المؤسسة');
    if (input.branchId) {
      const branch = await prisma.organizationBranch.findFirst({
        where: { id: input.branchId, organizationId: input.organizationId, isActive: true },
        select: { id: true },
      });
      if (!branch) return fail(422, 'BRANCH_NOT_FOUND', 'الفرع غير متوفر');
      if (practice.branchId && practice.branchId !== input.branchId) {
        return fail(422, 'BRANCH_NOT_ALLOWED', 'هذا الفرع غير مرتبط بعقد الطبيب');
      }
    }

    const overlap = await prisma.doctorAvailability.findFirst({
      where: {
        doctorProfileId: user.doctorProfileId,
        organizationId: input.organizationId,
        branchId: input.branchId ?? null,
        dayOfWeek: input.dayOfWeek,
        isActive: true,
        startTime: { lt: input.endTime },
        endTime: { gt: input.startTime },
      },
      select: { id: true },
    });
    if (overlap) return fail(409, 'OVERLAP', 'يوجد وقت عمل متداخل في نفس اليوم');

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
      },
    });

    await writeAudit({
      organizationId: input.organizationId,
      actorUserId: user.id,
      action: 'availability.created',
      entity: 'DoctorAvailability',
      entityId: availability.id,
      metadata: { dayOfWeek: input.dayOfWeek, startTime: input.startTime, endTime: input.endTime },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(availability, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
