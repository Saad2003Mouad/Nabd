import { prisma, Prisma } from '@nabd/db';
import {
  parseDateKey,
  wallClockToUtc,
  weekdayForDateKey,
  zonedDateKey,
  zonedDayRange,
} from './time';

type DbClient = Prisma.TransactionClient;

const BLOCKING_STATUSES = ['CANCELLED', 'NO_SHOW', 'RESCHEDULED'] as const;

export type BookingLocation = {
  organizationId: string;
  branchId: string;
};

export type BookingContext = {
  organization: {
    id: string;
    name: string;
    slug: string;
    timezone: string;
    isPublished: boolean;
  };
  branch: {
    id: string;
    name: string;
    city: string | null;
    address: string | null;
    timezone: string;
  };
  doctor: {
    id: string;
    name: string;
    travelBufferMinutes: number;
  };
  affiliation: {
    id: string;
    travelBufferMinutes: number;
    authorizedServiceIds: string[];
  };
  service: {
    id: string;
    code: string;
    name: string;
    type: string;
    durationMinutes: number;
    price: number;
    currency: string;
    departmentId: string | null;
  };
  timeZone: string;
  travelBufferMinutes: number;
};

export type BookingContextInput = {
  organizationId: string;
  branchId: string;
  doctorProfileId: string;
  serviceId: string;
};

export async function resolveBookingContext(
  input: BookingContextInput,
  options: { client?: DbClient; requirePublished?: boolean; allowUnverifiedDoctor?: boolean } = {},
): Promise<BookingContext> {
  const client = options.client ?? prisma;
  const requirePublished = options.requirePublished ?? true;

  const [organization, branch, doctor, affiliation, service] = await Promise.all([
    client.organization.findFirst({
      where: {
        id: input.organizationId,
        status: 'APPROVED',
        ...(requirePublished ? { isPublished: true } : {}),
      },
      select: { id: true, name: true, slug: true, timezone: true, isPublished: true },
    }),
    client.organizationBranch.findFirst({
      where: { id: input.branchId, organizationId: input.organizationId, isActive: true },
      select: { id: true, name: true, city: true, address: true, timezone: true },
    }),
    client.doctorProfile.findFirst({
      where: { id: input.doctorProfileId },
      select: {
        id: true,
        verificationStatus: true,
        travelBufferMinutes: true,
        user: { select: { name: true } },
      },
    }),
    client.doctorOrganization.findFirst({
      where: {
        doctorProfileId: input.doctorProfileId,
        organizationId: input.organizationId,
        branchId: input.branchId,
        status: 'ACTIVE',
      },
      select: {
        id: true,
        travelBufferMinutes: true,
        authorizedServices: {
          where: { isActive: true },
          select: { serviceId: true },
        },
      },
    }),
    input.serviceId
      ? client.organizationService.findFirst({
          where: {
            id: input.serviceId,
            organizationId: input.organizationId,
            isActive: true,
            ...(requirePublished ? { isBookable: true } : {}),
          },
          select: {
            id: true,
            code: true,
            name: true,
            type: true,
            durationMinutes: true,
            price: true,
            currency: true,
            departmentId: true,
          },
        })
      : Promise.resolve(null),
  ]);

  if (!organization) throw new Error('ORGANIZATION_NOT_AVAILABLE');
  if (!branch) throw new Error('BRANCH_NOT_FOUND');
  if (!doctor) throw new Error('DOCTOR_NOT_FOUND');
  if (!options.allowUnverifiedDoctor && doctor.verificationStatus !== 'VERIFIED') {
    throw new Error('DOCTOR_NOT_VERIFIED');
  }
  if (!affiliation) throw new Error('DOCTOR_NOT_IN_BRANCH');
  if (!service) throw new Error('SERVICE_NOT_FOUND');
  if (!affiliation.authorizedServices.some((item) => item.serviceId === service.id)) {
    throw new Error('SERVICE_NOT_AUTHORIZED');
  }

  const doctorBuffer = Math.max(0, doctor.travelBufferMinutes ?? 15);
  const affiliationBuffer = Math.max(0, affiliation.travelBufferMinutes ?? 0);

  return {
    organization,
    branch,
    doctor: {
      id: doctor.id,
      name: doctor.user.name,
      travelBufferMinutes: doctorBuffer,
    },
    affiliation: {
      id: affiliation.id,
      travelBufferMinutes: affiliationBuffer,
      authorizedServiceIds: affiliation.authorizedServices.map((item) => item.serviceId),
    },
    service: {
      id: service.id,
      code: service.code,
      name: service.name,
      type: service.type,
      durationMinutes: service.durationMinutes,
      price: Number(service.price ?? 0),
      currency: service.currency,
      departmentId: service.departmentId,
    },
    timeZone: branch.timezone || organization.timezone || 'Asia/Aden',
    travelBufferMinutes: Math.max(doctorBuffer, affiliationBuffer),
  };
}

type AppointmentBlock = {
  id: string;
  organizationId: string;
  branchId: string;
  startAt: Date;
  endAt: Date;
};

export type SlotWindow = { startAt: string; endAt: string };

export function isSlotBlockedByAppointment(
  slotStart: Date,
  slotEnd: Date,
  location: BookingLocation,
  appointment: AppointmentBlock,
  travelBufferMinutes: number,
) {
  const sameLocation =
    appointment.organizationId === location.organizationId &&
    appointment.branchId === location.branchId;
  if (sameLocation) {
    return slotStart < appointment.endAt && slotEnd > appointment.startAt;
  }
  const bufferMs = Math.max(0, travelBufferMinutes) * 60_000;
  const appointmentStart = appointment.startAt.getTime();
  const appointmentEnd = appointment.endAt.getTime();
  return (
    slotStart.getTime() < appointmentEnd + bufferMs &&
    slotEnd.getTime() + bufferMs > appointmentStart
  );
}

function leaveScopeWhere(organizationId: string, branchId: string): Prisma.DoctorLeaveWhereInput {
  return {
    OR: [
      { organizationId: null, branchId: null },
      { organizationId, branchId: null },
      { organizationId, branchId },
    ],
  };
}

async function computeSlots(
  client: DbClient,
  context: BookingContext,
  input: { date: string; excludeAppointmentId?: string; now?: Date },
): Promise<{ dateKey: string; timeZone: string; slots: SlotWindow[] }> {
  const timeZone = context.timeZone;
  const dateKey = parseDateKey(input.date) ? input.date : zonedDateKey(input.date, timeZone);
  const dayOfWeek = weekdayForDateKey(dateKey);
  if (dayOfWeek === null) return { dateKey, timeZone, slots: [] };

  const duration = Math.max(5, context.service.durationMinutes);
  const availability = await client.doctorAvailability.findMany({
    where: {
      doctorProfileId: context.doctor.id,
      organizationId: context.organization.id,
      dayOfWeek,
      isActive: true,
      isApproved: true,
      OR: [{ branchId: context.branch.id }, { branchId: null }],
    },
    orderBy: { startTime: 'asc' },
  });
  if (!availability.length) return { dateKey, timeZone, slots: [] };

  const { start: dayStart, end: dayEnd } = zonedDayRange(dateKey, timeZone);
  const bufferMs = context.travelBufferMinutes * 60_000;

  const [appointments, leaves] = await Promise.all([
    client.appointment.findMany({
      where: {
        doctorProfileId: context.doctor.id,
        status: { notIn: [...BLOCKING_STATUSES] },
        startAt: { lt: new Date(dayEnd.getTime() + bufferMs) },
        endAt: { gt: new Date(dayStart.getTime() - bufferMs) },
        ...(input.excludeAppointmentId ? { id: { not: input.excludeAppointmentId } } : {}),
      },
      select: { id: true, organizationId: true, branchId: true, startAt: true, endAt: true },
    }),
    client.doctorLeave.findMany({
      where: {
        doctorProfileId: context.doctor.id,
        status: 'APPROVED',
        startAt: { lt: dayEnd },
        endAt: { gt: dayStart },
        ...leaveScopeWhere(context.organization.id, context.branch.id),
      },
      select: { startAt: true, endAt: true },
    }),
  ]);

  const parsed = parseDateKey(dateKey);
  if (!parsed) return { dateKey, timeZone, slots: [] };
  const now = (input.now ?? new Date()).getTime();
  const slots = new Map<string, SlotWindow>();
  const location: BookingLocation = {
    organizationId: context.organization.id,
    branchId: context.branch.id,
  };

  for (const window of availability) {
    const [startHour, startMinute] = window.startTime.split(':').map(Number);
    const [endHour, endMinute] = window.endTime.split(':').map(Number);
    if ([startHour, startMinute, endHour, endMinute].some((value) => Number.isNaN(value))) continue;
    let cursor = wallClockToUtc(parsed.year, parsed.month, parsed.day, startHour, startMinute, timeZone);
    let limit = wallClockToUtc(parsed.year, parsed.month, parsed.day, endHour, endMinute, timeZone);
    if (limit.getTime() <= cursor.getTime()) {
      limit = new Date(limit.getTime() + 24 * 60 * 60_000);
    }

    while (cursor.getTime() + duration * 60_000 <= limit.getTime()) {
      const slotEnd = new Date(cursor.getTime() + duration * 60_000);
      const onLeave = leaves.some((leave) => cursor < leave.endAt && slotEnd > leave.startAt);
      const blocked = appointments.some((appointment) =>
        isSlotBlockedByAppointment(
          cursor,
          slotEnd,
          location,
          appointment,
          context.travelBufferMinutes,
        ),
      );
      if (!onLeave && !blocked && cursor.getTime() > now) {
        slots.set(cursor.toISOString(), { startAt: cursor.toISOString(), endAt: slotEnd.toISOString() });
      }
      cursor = new Date(cursor.getTime() + duration * 60_000);
    }
  }

  return {
    dateKey,
    timeZone,
    slots: Array.from(slots.values()).sort((a, b) => a.startAt.localeCompare(b.startAt)),
  };
}

export async function getAvailableSlots(input: {
  organizationId: string;
  branchId?: string;
  doctorProfileId: string;
  serviceId?: string;
  date: string;
  serviceDurationMinutes?: number;
  timeZone?: string;
  excludeAppointmentId?: string;
  client?: DbClient;
  requirePublished?: boolean;
}) {
  if (!input.branchId) throw new Error('BRANCH_REQUIRED');
  if (!input.serviceId) throw new Error('SERVICE_REQUIRED');
  const client = input.client ?? prisma;
  const context = await resolveBookingContext(
    {
      organizationId: input.organizationId,
      branchId: input.branchId,
      doctorProfileId: input.doctorProfileId,
      serviceId: input.serviceId,
    },
    { client, requirePublished: input.requirePublished ?? true },
  );
  return computeSlots(client, context, {
    date: input.date,
    excludeAppointmentId: input.excludeAppointmentId,
  });
}

async function lockDoctorCalendar(tx: DbClient, doctorProfileId: string) {
  // Transaction-scoped advisory lock: serializes all bookings/reschedules for
  // one doctor across every organization and API instance.
  // PostgreSQL returns `void` from pg_advisory_xact_lock; queryRaw tries to
  // deserialize that value and fails before the appointment can be created.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${doctorProfileId}))`;
}

function isSerializationError(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === 'P2034' || error.code === 'P2002')
  );
}

async function runSerializable<T>(operation: (tx: DbClient) => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 20_000,
      });
    } catch (error) {
      lastError = error;
      if (!isSerializationError(error) || attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)));
    }
  }
  throw lastError;
}

export type CreateAppointmentInput = {
  organizationId: string;
  branchId: string;
  doctorProfileId: string;
  organizationPatientId: string;
  serviceId: string;
  startAt: string;
  type?: 'IN_PERSON' | 'TELEMEDICINE';
  reason?: string;
  createdById?: string;
};

export async function createAppointment(input: CreateAppointmentInput) {
  const startAt = new Date(input.startAt);
  if (Number.isNaN(startAt.getTime())) throw new Error('INVALID_DATE');

  try {
    return await runSerializable(async (tx) => {
      await lockDoctorCalendar(tx, input.doctorProfileId);
      const context = await resolveBookingContext(
        {
          organizationId: input.organizationId,
          branchId: input.branchId,
          doctorProfileId: input.doctorProfileId,
          serviceId: input.serviceId,
        },
        { client: tx, requirePublished: true },
      );

      const orgPatient = await tx.organizationPatient.findFirst({
        where: { id: input.organizationPatientId, organizationId: input.organizationId },
        select: { id: true },
      });
      if (!orgPatient) throw new Error('PATIENT_NOT_IN_ORGANIZATION');

      const slots = await computeSlots(tx, context, { date: startAt.toISOString() });
      const requestedStart = startAt.getTime();
      const slotIsOpen = slots.slots.some(
        (slot) => Math.abs(new Date(slot.startAt).getTime() - requestedStart) < 60_000,
      );
      if (!slotIsOpen) throw new Error('SLOT_UNAVAILABLE');

      const endAt = new Date(startAt.getTime() + context.service.durationMinutes * 60_000);

      return tx.appointment.create({
        data: {
          organizationId: input.organizationId,
          branchId: input.branchId,
          departmentId: context.service.departmentId,
          doctorProfileId: input.doctorProfileId,
          organizationPatientId: input.organizationPatientId,
          serviceId: input.serviceId,
          startAt,
          endAt,
          type: input.type ?? 'IN_PERSON',
          status: 'CONFIRMED',
          reason: input.reason,
          createdById: input.createdById,
        },
        include: {
          organization: { select: { name: true, slug: true } },
          branch: { select: { name: true } },
          doctorProfile: { include: { user: { select: { name: true } } } },
          service: { select: { name: true } },
        },
      });
    });
  } catch (error) {
    if (isSerializationError(error)) throw new Error('SLOT_CONFLICT');
    throw error;
  }
}

export type RescheduleActor =
  | { kind: 'PATIENT'; userId: string; patientProfileId: string }
  | { kind: 'DOCTOR'; userId: string; doctorProfileId: string }
  | { kind: 'ORG'; userId: string; organizationId: string };

export async function rescheduleAppointment(input: {
  appointmentId: string;
  startAt: string;
  branchId?: string;
  serviceId?: string;
  reason?: string;
  actor: RescheduleActor;
}) {
  const newStart = new Date(input.startAt);
  if (Number.isNaN(newStart.getTime())) throw new Error('INVALID_DATE');
  if (newStart.getTime() < Date.now() + 60_000) throw new Error('PAST_DATE');

  const existing = await prisma.appointment.findUnique({
    where: { id: input.appointmentId },
    include: { organizationPatient: { select: { patientProfileId: true } } },
  });
  if (!existing) throw new Error('NOT_FOUND');
  if (!['PENDING', 'CONFIRMED'].includes(existing.status)) throw new Error('NOT_RESCHEDULABLE');

  if (input.actor.kind === 'PATIENT') {
    if (existing.organizationPatient.patientProfileId !== input.actor.patientProfileId) {
      throw new Error('FORBIDDEN');
    }
    if (
      (input.branchId && input.branchId !== existing.branchId) ||
      (input.serviceId && input.serviceId !== existing.serviceId)
    ) {
      throw new Error('RESCHEDULE_FORBIDDEN');
    }
  } else if (input.actor.kind === 'DOCTOR') {
    if (existing.doctorProfileId !== input.actor.doctorProfileId) throw new Error('FORBIDDEN');
    if (
      (input.branchId && input.branchId !== existing.branchId) ||
      (input.serviceId && input.serviceId !== existing.serviceId)
    ) {
      throw new Error('RESCHEDULE_FORBIDDEN');
    }
  } else if (existing.organizationId !== input.actor.organizationId) {
    throw new Error('FORBIDDEN');
  }

  const branchId = input.branchId ?? existing.branchId;
  const serviceId = input.serviceId ?? existing.serviceId;

  try {
    return await runSerializable(async (tx) => {
      await lockDoctorCalendar(tx, existing.doctorProfileId);
      const current = await tx.appointment.findUnique({
        where: { id: existing.id },
        select: {
          id: true,
          status: true,
          organizationId: true,
          branchId: true,
          doctorProfileId: true,
          serviceId: true,
          type: true,
          reason: true,
          organizationPatientId: true,
        },
      });
      if (!current) throw new Error('NOT_FOUND');
      if (!['PENDING', 'CONFIRMED'].includes(current.status)) throw new Error('NOT_RESCHEDULABLE');

      const context = await resolveBookingContext(
        {
          organizationId: current.organizationId,
          branchId,
          doctorProfileId: current.doctorProfileId,
          serviceId,
        },
        { client: tx, requirePublished: true },
      );

      const slots = await computeSlots(tx, context, {
        date: newStart.toISOString(),
        excludeAppointmentId: current.id,
      });
      const requestedStart = newStart.getTime();
      const slotIsOpen = slots.slots.some(
        (slot) => Math.abs(new Date(slot.startAt).getTime() - requestedStart) < 60_000,
      );
      if (!slotIsOpen) throw new Error('SLOT_CONFLICT');

      const endAt = new Date(newStart.getTime() + context.service.durationMinutes * 60_000);

      await tx.appointment.update({
        where: { id: current.id },
        data: {
          status: 'RESCHEDULED',
          cancellationReason: input.reason ?? 'أُعيد جدولة الموعد',
        },
      });

      return tx.appointment.create({
        data: {
          organizationId: current.organizationId,
          branchId,
          departmentId: context.service.departmentId,
          doctorProfileId: current.doctorProfileId,
          organizationPatientId: current.organizationPatientId,
          serviceId,
          type: current.type,
          status: 'CONFIRMED',
          startAt: newStart,
          endAt,
          reason: input.reason ?? current.reason,
          rescheduledFromId: current.id,
          createdById: input.actor.userId,
        },
        include: {
          organization: { select: { name: true, slug: true } },
          branch: { select: { name: true } },
          doctorProfile: { include: { user: { select: { name: true } } } },
          service: { select: { name: true } },
        },
      });
    });
  } catch (error) {
    if (isSerializationError(error)) throw new Error('SLOT_CONFLICT');
    throw error;
  }
}

export async function findOverlappingAvailability(input: {
  doctorProfileId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  excludeId?: string;
  client?: DbClient;
}) {
  const client = input.client ?? prisma;
  const rows = await client.doctorAvailability.findMany({
    where: {
      doctorProfileId: input.doctorProfileId,
      dayOfWeek: input.dayOfWeek,
      isActive: true,
      ...(input.excludeId ? { id: { not: input.excludeId } } : {}),
    },
    select: {
      id: true,
      organizationId: true,
      branchId: true,
      startTime: true,
      endTime: true,
      isApproved: true,
      organization: { select: { name: true } },
      branch: { select: { name: true } },
    },
  });
  return (
    rows.find((row) => row.startTime < input.endTime && row.endTime > input.startTime) ?? null
  );
}

export async function getDoctorGlobalSchedule(
  doctorProfileId: string,
  input: { from: Date; to: Date },
) {
  const [doctor, appointments, leaves, availabilities] = await Promise.all([
    prisma.doctorProfile.findUnique({
      where: { id: doctorProfileId },
      select: {
        id: true,
        verificationStatus: true,
        travelBufferMinutes: true,
        user: { select: { name: true, email: true, phone: true } },
        organizations: {
          orderBy: { createdAt: 'asc' },
          include: {
            organization: { select: { id: true, name: true, slug: true, type: true, timezone: true } },
            branch: { select: { id: true, name: true, city: true, timezone: true } },
            authorizedServices: {
              where: { isActive: true },
              include: { service: { select: { id: true, name: true, durationMinutes: true, isActive: true } } },
            },
          },
        },
      },
    }),
    prisma.appointment.findMany({
      where: {
        doctorProfileId,
        startAt: { gte: input.from, lt: input.to },
      },
      orderBy: { startAt: 'asc' },
      include: {
        organization: { select: { id: true, name: true, timezone: true } },
        branch: { select: { id: true, name: true, city: true } },
        service: { select: { name: true, durationMinutes: true } },
        organizationPatient: {
          include: { patientProfile: { include: { user: { select: { name: true, phone: true } } } } },
        },
      },
    }),
    prisma.doctorLeave.findMany({
      where: {
        doctorProfileId,
        status: 'APPROVED',
        startAt: { lt: input.to },
        endAt: { gt: input.from },
      },
      orderBy: { startAt: 'asc' },
      include: {
        organization: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
      },
    }),
    prisma.doctorAvailability.findMany({
      where: { doctorProfileId, isActive: true },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      include: {
        organization: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
      },
    }),
  ]);
  return { doctor, appointments, leaves, availabilities };
}
