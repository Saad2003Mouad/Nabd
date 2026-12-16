import { prisma } from '@nabd/db';
import { createAppointmentSchema } from '@nabd/contracts';
import { requireSession } from '@nabd/auth';
import { createAppointment } from '@nabd/core';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, rateLimit, readJson } from '@/lib/http';

export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذا الحساب ليس حساب مريض');

    const url = new URL(request.url);
    const upcoming = url.searchParams.get('upcoming') === 'true';
    const items = await prisma.appointment.findMany({
      where: {
        organizationPatient: { patientProfileId: user.patientProfileId },
        ...(upcoming ? { startAt: { gte: new Date() } } : {}),
      },
      orderBy: { startAt: upcoming ? 'asc' : 'desc' },
      take: 50,
      include: {
        organization: { select: { id: true, name: true, slug: true, timezone: true } },
        branch: { select: { id: true, name: true, city: true } },
        doctorProfile: { include: { user: { select: { name: true } } } },
        service: { select: { name: true, durationMinutes: true, price: true, currency: true } },
      },
    });

    return ok({ items });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSession(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذا الحساب ليس حساب مريض');

    const ip = clientIp(request);
    rateLimit(`booking:patient:${user.id}`, 10, 60 * 60_000);
    const input = createAppointmentSchema.parse(await readJson(request));

    const startAt = new Date(input.startAt);
    if (Number.isNaN(startAt.getTime())) return fail(422, 'INVALID_DATE', 'تاريخ الموعد غير صحيح');
    if (startAt.getTime() < Date.now() + 5 * 60_000) return fail(422, 'PAST_DATE', 'اختر موعدًا قادمًا');
    if (startAt.getTime() > Date.now() + 120 * 24 * 60 * 60_000) {
      return fail(422, 'TOO_FAR', 'لا يمكن الحجز قبل أكثر من 120 يومًا');
    }

    const organization = await prisma.organization.findFirst({
      where: { id: input.organizationId, status: 'APPROVED' },
      select: { id: true },
    });
    if (!organization) return fail(404, 'ORGANIZATION_NOT_FOUND', 'المؤسسة غير متوفرة');

    const branch = await prisma.organizationBranch.findFirst({
      where: { id: input.branchId, organizationId: input.organizationId, isActive: true },
      select: { id: true },
    });
    if (!branch) return fail(422, 'BRANCH_NOT_FOUND', 'الفرع غير متوفر');

    const existing = await prisma.organizationPatient.findUnique({
      where: {
        organizationId_patientProfileId: {
          organizationId: input.organizationId,
          patientProfileId: user.patientProfileId,
        },
      },
      select: { id: true },
    });

    const organizationPatient =
      existing ??
      (await prisma.organizationPatient.create({
        data: {
          organizationId: input.organizationId,
          patientProfileId: user.patientProfileId,
          fileNumber: `NBD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          status: 'ACTIVE',
          createdById: user.id,
        },
        select: { id: true },
      }));

    try {
      const appointment = await createAppointment({
        organizationId: input.organizationId,
        branchId: input.branchId,
        doctorProfileId: input.doctorProfileId,
        organizationPatientId: organizationPatient.id,
        serviceId: input.serviceId,
        startAt: input.startAt,
        type: input.type,
        reason: input.reason,
        createdById: user.id,
      });

      await writeAudit({
        organizationId: input.organizationId,
        actorUserId: user.id,
        action: 'appointment.created',
        entity: 'Appointment',
        entityId: appointment.id,
        metadata: { reference: appointment.reference, startAt: appointment.startAt.toISOString() },
        ip,
        userAgent: request.headers.get('user-agent'),
      });

      return ok(appointment, { status: 201 });
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      if (code === 'SLOT_CONFLICT') return fail(409, code, 'هذا الموعد لم يعد متاحًا. اختر وقتًا آخر.');
      if (code === 'SLOT_UNAVAILABLE') return fail(409, code, 'الوقت المختار خارج أوقات عمل الطبيب أو لم يعد متاحًا.');
      if (code === 'SERVICE_NOT_FOUND') return fail(422, code, 'الخدمة غير متوفرة');
      if (code === 'DOCTOR_NOT_IN_ORGANIZATION') return fail(422, code, 'الطبيب غير مرتبط بهذه المؤسسة');
      if (code === 'DOCTOR_NOT_IN_BRANCH') return fail(422, code, 'الطبيب لا يعمل في هذا الفرع');
      if (code === 'PATIENT_NOT_IN_ORGANIZATION') return fail(422, code, 'ملف المريض غير مرتبط بهذه المؤسسة');
      if (code === 'ORGANIZATION_NOT_FOUND') return fail(404, code, 'المؤسسة غير متوفرة');
      throw error;
    }
  } catch (error) {
    return handleError(error);
  }
}
