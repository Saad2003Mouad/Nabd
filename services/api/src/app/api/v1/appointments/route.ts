import { prisma } from '@nabd/db';
import { createAppointmentSchema } from '@nabd/contracts';
import { requireSession } from '@nabd/auth';
import { createAppointment } from '@nabd/core';
import { writeAudit } from '@nabd/core';
import { clientIp, enforceRateLimit, fail, handleError, ok, readJson } from '@/lib/http';
import { withIdempotency } from '@/lib/idempotency';
import { bookingErrorResponse } from '@/lib/booking-errors';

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
    await enforceRateLimit({ key: `booking:patient:${user.id}`, limit: 10, windowMs: 60 * 60_000 });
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
      const { data: appointment, replayed } = await withIdempotency(
        request,
        {
          userId: user.id,
          organizationId: input.organizationId,
          endpoint: 'POST:/api/v1/appointments',
          payload: input,
        },
        async () => {
          const created = await createAppointment({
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
            entityId: created.id,
            metadata: { reference: created.reference, startAt: created.startAt.toISOString() },
            ip,
            userAgent: request.headers.get('user-agent'),
          });
          return created;
        },
      );

      return ok(appointment, {
        status: replayed ? 200 : 201,
        ...(replayed ? { headers: { 'x-idempotent-replay': 'true' } } : {}),
      });
    } catch (error) {
      const mapped = bookingErrorResponse(error);
      if (mapped) return mapped;
      throw error;
    }
  } catch (error) {
    return handleError(error);
  }
}
