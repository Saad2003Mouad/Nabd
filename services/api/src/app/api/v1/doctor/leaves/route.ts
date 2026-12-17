import { prisma } from '@nabd/db';
import { doctorLeaveSchema } from '@nabd/contracts';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'هذا الحساب ليس حساب طبيب');

    const leaves = await prisma.doctorLeave.findMany({
      where: { doctorProfileId: user.doctorProfileId },
      orderBy: { startAt: 'desc' },
      take: 100,
    });
    return ok({ items: leaves });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSession(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'هذا الحساب ليس حساب طبيب');
    const input = doctorLeaveSchema.parse(await readJson(request));

    const startAt = new Date(input.startAt);
    const endAt = new Date(input.endAt);
    if (endAt.getTime() <= Date.now()) {
      return fail(422, 'PAST_DATE', 'اختر فترة إجازة قادمة');
    }

    let organizationId: string | null = null;
    let branchId: string | null = null;
    if (input.organizationId || input.branchId) {
      const practice = await prisma.doctorOrganization.findFirst({
        where: {
          doctorProfileId: user.doctorProfileId,
          status: 'ACTIVE',
          ...(input.organizationId ? { organizationId: input.organizationId } : {}),
          ...(input.branchId ? { branchId: input.branchId } : {}),
        },
        select: { organizationId: true, branchId: true },
      });
      if (!practice) {
        return fail(422, 'DOCTOR_NOT_IN_BRANCH', 'الطبيب غير مرتبط بهذا الموقع بشكل مفعّل');
      }
      organizationId = practice.organizationId;
      branchId = input.branchId ? practice.branchId : null;
    }

    const leave = await prisma.doctorLeave.create({
      data: {
        doctorProfileId: user.doctorProfileId,
        organizationId,
        branchId,
        startAt,
        endAt,
        status: 'APPROVED',
        reason: input.reason?.trim() || null,
        createdById: user.id,
      },
    });

    await writeAudit({
      actorUserId: user.id,
      action: 'doctor.leave.created',
      entity: 'DoctorLeave',
      entityId: leave.id,
      metadata: { startAt: startAt.toISOString(), endAt: endAt.toISOString() },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(leave, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
