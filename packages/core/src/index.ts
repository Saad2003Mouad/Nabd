import { prisma, Prisma } from '@nabd/db';

export type AuditInput = {
  organizationId?: string | null;
  actorUserId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ip?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
};

export async function writeAudit(input: AuditInput) {
  try {
    await prisma.auditLog.create({
      data: {
        organizationId: input.organizationId ?? null,
        actorUserId: input.actorUserId ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        metadata: input.metadata,
        ip: input.ip ?? null,
        userAgent: input.userAgent?.slice(0, 500) ?? null,
        requestId: input.requestId ?? null,
      },
    });
  } catch (error) {
    console.error('[audit] failed to persist audit event', error);
  }
}

const dateKeyFormatters = new Map<string, Intl.DateTimeFormat>();
const wallClockFormatters = new Map<string, Intl.DateTimeFormat>();

function dateKeyFormatter(timeZone: string) {
  let formatter = dateKeyFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    dateKeyFormatters.set(timeZone, formatter);
  }
  return formatter;
}

function wallClockFormatter(timeZone: string) {
  let formatter = wallClockFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    wallClockFormatters.set(timeZone, formatter);
  }
  return formatter;
}

function partsToRecord(parts: Intl.DateTimeFormatPart[]) {
  return Object.fromEntries(parts.map((part) => [part.type, part.value])) as Record<string, string>;
}

/** Calendar date (YYYY-MM-DD) as seen in a specific IANA time zone. */
export function zonedDateKey(value: Date | string, timeZone: string) {
  const date = typeof value === 'string' ? new Date(value) : value;
  const parts = partsToRecord(dateKeyFormatter(timeZone).formatToParts(date));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function parseDateKey(key: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/** Converts a wall-clock time in a time zone to the matching UTC instant. */
function wallClockToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
) {
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0));
  const parts = partsToRecord(wallClockFormatter(timeZone).formatToParts(guess));
  const represented = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  const offset = represented - guess.getTime();
  return new Date(guess.getTime() - offset);
}

/** UTC boundaries for one calendar day in a specific IANA time zone. */
export function zonedDayRange(dateKey: string, timeZone: string) {
  const parsed = parseDateKey(dateKey);
  if (!parsed) throw new Error('INVALID_DATE_KEY');
  const start = wallClockToUtc(parsed.year, parsed.month, parsed.day, 0, 0, timeZone);
  const next = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + 1));
  const end = wallClockToUtc(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), 0, 0, timeZone);
  return { start, end };
}

export function weekdayForDateKey(dateKey: string) {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return null;
  return new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay();
}

export function formatTimeInZone(value: Date | string, timeZone: string, locale = 'en') {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    numberingSystem: 'latn',
  }).format(date);
}

export function formatDateInZone(value: Date | string, timeZone: string, locale = 'en') {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export async function listOrganizations(input: {
  q?: string;
  type?: string;
  countryCode?: string;
  city?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, input.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, input.pageSize ?? 12));
  const where: Prisma.OrganizationWhereInput = {
    status: 'APPROVED',
    ...(input.type ? { type: input.type as never } : {}),
    ...(input.countryCode ? { countryCode: input.countryCode } : {}),
    ...(input.city ? { city: { contains: input.city, mode: 'insensitive' } } : {}),
    ...(input.q
      ? {
          OR: [
            { name: { contains: input.q, mode: 'insensitive' } },
            { description: { contains: input.q, mode: 'insensitive' } },
            { services: { some: { name: { contains: input.q, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.organization.findMany({
      where,
      orderBy: [{ approvedAt: 'desc' }, { name: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        slug: true,
        name: true,
        type: true,
        city: true,
        countryCode: true,
        description: true,
        logoFileId: true,
        phone: true,
        _count: { select: { branches: true, services: true, doctorOrganizations: true } },
      },
    }),
    prisma.organization.count({ where }),
  ]);

  return { items, total, page, pageSize, pages: Math.ceil(total / pageSize) };
}

export async function listDoctors(input: {
  q?: string;
  specialty?: string;
  organizationId?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, input.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, input.pageSize ?? 12));
  const where: Prisma.DoctorProfileWhereInput = {
    verificationStatus: 'VERIFIED',
    ...(input.specialty ? { specialties: { has: input.specialty } } : {}),
    ...(input.organizationId
      ? { organizations: { some: { organizationId: input.organizationId, status: 'ACTIVE' } } }
      : { organizations: { some: { status: 'ACTIVE', organization: { status: 'APPROVED' } } } }),
    ...(input.q
      ? {
          OR: [
            { user: { name: { contains: input.q, mode: 'insensitive' } } },
            { bio: { contains: input.q, mode: 'insensitive' } },
            { specialties: { has: input.q } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.doctorProfile.findMany({
      where,
      orderBy: [{ yearsOfExperience: 'desc' }, { createdAt: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        user: { select: { id: true, name: true, avatarFileId: true } },
        organizations: {
          where: { status: 'ACTIVE' },
          include: {
            organization: { select: { id: true, slug: true, name: true, city: true } },
            branch: { select: { id: true, name: true, city: true } },
          },
        },
      },
    }),
    prisma.doctorProfile.count({ where }),
  ]);

  return { items, total, page, pageSize, pages: Math.ceil(total / pageSize) };
}

export async function getDoctorById(id: string) {
  return prisma.doctorProfile.findFirst({
    where: { id, verificationStatus: 'VERIFIED' },
    include: {
      user: { select: { id: true, name: true, avatarFileId: true, email: true } },
      organizations: {
        where: { status: 'ACTIVE', organization: { status: 'APPROVED' } },
        include: {
          organization: {
            select: {
              id: true,
              slug: true,
              name: true,
              city: true,
              type: true,
              description: true,
              timezone: true,
              branches: {
                where: { isActive: true },
                orderBy: { isPrimary: 'desc' },
                select: { id: true, name: true, city: true, address: true },
              },
              services: {
                where: { isActive: true },
                orderBy: { name: 'asc' },
                select: {
                  id: true,
                  code: true,
                  name: true,
                  type: true,
                  durationMinutes: true,
                  price: true,
                  currency: true,
                },
              },
            },
          },
          branch: { select: { id: true, name: true, city: true, address: true } },
        },
      },
      availabilities: { where: { isActive: true }, orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }] },
    },
  });
}

export async function getOrganizationBySlug(slug: string) {
  return prisma.organization.findFirst({
    where: { slug, status: 'APPROVED' },
    include: {
      branches: { where: { isActive: true }, orderBy: { isPrimary: 'desc' } },
      departments: { where: { isActive: true }, orderBy: { name: 'asc' } },
      services: { where: { isActive: true }, orderBy: { name: 'asc' } },
      doctorOrganizations: {
        where: { status: 'ACTIVE' },
        include: {
          doctorProfile: {
            include: { user: { select: { id: true, name: true, avatarFileId: true } } },
          },
          branch: { select: { id: true, name: true } },
        },
      },
    },
  });
}

export async function getPatientDashboard(patientProfileId: string) {
  const now = new Date();
  const [upcoming, recentEncounters, consents, unreadNotifications, organizations] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        organizationPatient: { patientProfileId },
        startAt: { gte: now },
        status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
      },
      orderBy: { startAt: 'asc' },
      take: 5,
      include: {
        organization: { select: { id: true, name: true, slug: true } },
        branch: { select: { id: true, name: true } },
        doctorProfile: { include: { user: { select: { name: true } } } },
        service: { select: { name: true } },
      },
    }),
    prisma.clinicalEncounter.findMany({
      where: { organizationPatient: { patientProfileId }, status: 'SIGNED' },
      orderBy: { signedAt: 'desc' },
      take: 5,
      include: {
        organization: { select: { name: true, slug: true } },
        doctorProfile: { include: { user: { select: { name: true } } } },
        diagnoses: true,
      },
    }),
    prisma.patientConsent.findMany({
      where: { patientProfileId, status: 'ACTIVE' },
      include: { granteeOrganization: { select: { name: true, slug: true } } },
      orderBy: { grantedAt: 'desc' },
    }),
    prisma.notification.count({ where: { userId: (await prisma.patientProfile.findUnique({ where: { id: patientProfileId }, select: { userId: true } }))?.userId, readAt: null } }),
    prisma.organizationPatient.findMany({
      where: { patientProfileId },
      include: { organization: { select: { id: true, name: true, slug: true, type: true } } },
      orderBy: { updatedAt: 'desc' },
    }),
  ]);

  return { upcoming, recentEncounters, consents, unreadNotifications, organizations };
}

export async function getPatientChart(patientProfileId: string, organizationId?: string, actorUserId?: string) {
  const now = new Date();
  const sharingConsents = organizationId
    ? await prisma.patientConsent.findMany({
        where: {
          patientProfileId,
          granteeOrganizationId: organizationId,
          grantorOrganizationId: { not: null },
          status: 'ACTIVE',
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: { id: true, grantorOrganizationId: true, scope: true },
      })
    : [];
  const sourceScopes = new Map<string, Set<string>>();
  for (const consent of sharingConsents) {
    if (!consent.grantorOrganizationId) continue;
    const scopes = sourceScopes.get(consent.grantorOrganizationId) ?? new Set<string>();
    scopes.add(consent.scope);
    sourceScopes.set(consent.grantorOrganizationId, scopes);
  }
  const allowedOrganizationIds = organizationId
    ? [organizationId, ...sourceScopes.keys()]
    : undefined;
  const orgPatients = await prisma.organizationPatient.findMany({
    where: { patientProfileId, ...(allowedOrganizationIds ? { organizationId: { in: allowedOrganizationIds } } : {}) },
    select: { id: true, organizationId: true, organization: { select: { id: true, name: true, slug: true } } },
  });

  const localIds = new Set(orgPatients.filter((item) => !organizationId || item.organizationId === organizationId).map((item) => item.id));
  const idsFor = (scope: string) => orgPatients
    .filter((item) => localIds.has(item.id) || sourceScopes.get(item.organizationId)?.has('FULL_RECORD') || sourceScopes.get(item.organizationId)?.has(scope))
    .map((item) => item.id);
  const encounterIds = idsFor('ENCOUNTERS');
  const prescriptionIds = idsFor('PRESCRIPTIONS');
  const labIds = idsFor('LABS');
  const imagingIds = idsFor('IMAGING');
  const allergyIds = idsFor('ALLERGIES');
  const fullRecordIds = orgPatients.filter((item) => localIds.has(item.id) || sourceScopes.get(item.organizationId)?.has('FULL_RECORD')).map((item) => item.id);
  const sharedSourceIds = [...sourceScopes.keys()].filter((sourceId) => orgPatients.some((item) => item.organizationId === sourceId));
  if (organizationId && sharedSourceIds.length && actorUserId) {
    await writeAudit({
      organizationId,
      actorUserId,
      action: 'patient.chart.shared_records_viewed',
      entity: 'PatientProfile',
      entityId: patientProfileId,
      metadata: { sourceOrganizationIds: sharedSourceIds, consentIds: sharingConsents.filter((item) => item.grantorOrganizationId && sharedSourceIds.includes(item.grantorOrganizationId)).map((item) => item.id), scopes: [...new Set(sharingConsents.filter((item) => item.grantorOrganizationId && sharedSourceIds.includes(item.grantorOrganizationId)).map((item) => item.scope))] },
    });
  }
  if (!orgPatients.length) {
    return { organizations: orgPatients, sharedSourceIds, sharingConsents, encounters: [], prescriptions: [], labs: [], imaging: [], allergies: [], conditions: [], medications: [] };
  }

  const [encounters, prescriptions, labs, imaging, allergies, conditions, medications] = await Promise.all([
    prisma.clinicalEncounter.findMany({
      where: { organizationPatientId: { in: encounterIds }, status: 'SIGNED' },
      orderBy: { signedAt: 'desc' },
      include: {
        organization: { select: { name: true } },
        doctorProfile: { include: { user: { select: { name: true } } } },
        diagnoses: true,
      },
    }),
    prisma.prescription.findMany({
      where: { organizationPatientId: { in: prescriptionIds }, status: { in: ['ISSUED', 'DISPENSED'] } },
      orderBy: { createdAt: 'desc' },
      include: { organization: { select: { name: true } }, items: true },
    }),
    prisma.labOrder.findMany({
      where: { organizationPatientId: { in: labIds } },
      orderBy: { orderedAt: 'desc' },
      include: { organization: { select: { name: true } }, results: true },
    }),
    prisma.imagingOrder.findMany({
      where: { organizationPatientId: { in: imagingIds } },
      orderBy: { orderedAt: 'desc' },
      include: { organization: { select: { name: true } }, results: true },
    }),
    prisma.allergy.findMany({ where: { organizationPatientId: { in: allergyIds } }, orderBy: { createdAt: 'desc' } }),
    prisma.condition.findMany({ where: { organizationPatientId: { in: fullRecordIds } }, orderBy: { createdAt: 'desc' } }),
    prisma.medication.findMany({ where: { organizationPatientId: { in: fullRecordIds } }, orderBy: { createdAt: 'desc' } }),
  ]);

  return {
    organizations: orgPatients,
    sharedSourceIds,
    sharingConsents,
    encounters,
    prescriptions,
    labs,
    imaging,
    allergies,
    conditions,
    medications,
  };
}

export async function getDoctorDashboard(doctorProfileId: string, organizationId: string) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  const [today, upcoming, patients, pendingLabs, pendingImaging, unread] = await Promise.all([
    prisma.appointment.findMany({
      where: { doctorProfileId, organizationId, startAt: { gte: start, lt: end } },
      orderBy: { startAt: 'asc' },
      include: {
        organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true, phone: true } } } } } },
        service: { select: { name: true } },
        branch: { select: { name: true } },
      },
    }),
    prisma.appointment.findMany({
      where: { doctorProfileId, organizationId, startAt: { gte: end }, status: { in: ['PENDING', 'CONFIRMED'] } },
      orderBy: { startAt: 'asc' },
      take: 8,
      include: {
        organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true } } } } } },
        service: { select: { name: true } },
      },
    }),
    prisma.organizationPatient.count({ where: { organizationId } }),
    prisma.labOrder.count({ where: { organizationId, doctorProfileId, status: { in: ['ORDERED', 'IN_PROGRESS'] } } }),
    prisma.imagingOrder.count({ where: { organizationId, doctorProfileId, status: { in: ['ORDERED', 'IN_PROGRESS'] } } }),
    prisma.notification.count({ where: { userId: (await prisma.doctorProfile.findUnique({ where: { id: doctorProfileId }, select: { userId: true } }))?.userId, readAt: null } }),
  ]);

  return { today, upcoming, patients, pendingLabs, pendingImaging, unread };
}

export async function getOrganizationDashboard(organizationId: string) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  const monthStart = new Date(start.getFullYear(), start.getMonth(), 1);

  const [appointmentsToday, patients, doctors, staff, revenue, pendingInvoices, recentAppointments, branches, services] = await Promise.all([
    prisma.appointment.count({ where: { organizationId, startAt: { gte: start, lt: end } } }),
    prisma.organizationPatient.count({ where: { organizationId } }),
    prisma.doctorOrganization.count({ where: { organizationId, status: 'ACTIVE' } }),
    prisma.membership.count({ where: { organizationId, status: 'ACTIVE' } }),
    prisma.payment.aggregate({
      where: { organizationId, status: 'SUCCEEDED', paidAt: { gte: monthStart } },
      _sum: { amount: true },
    }),
    prisma.invoice.count({ where: { organizationId, status: { in: ['ISSUED', 'PARTIALLY_PAID'] } } }),
    prisma.appointment.findMany({
      where: { organizationId, startAt: { gte: start } },
      orderBy: { startAt: 'asc' },
      take: 8,
      include: {
        organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true } } } } } },
        doctorProfile: { include: { user: { select: { name: true } } } },
        service: { select: { name: true } },
      },
    }),
    prisma.organizationBranch.count({ where: { organizationId, isActive: true } }),
    prisma.organizationService.count({ where: { organizationId, isActive: true } }),
  ]);

  return {
    appointmentsToday,
    patients,
    doctors,
    staff,
    revenue: Number(revenue._sum.amount ?? 0),
    pendingInvoices,
    recentAppointments,
    branches,
    services,
  };
}

export async function getPlatformDashboard() {
  const [organizations, pendingOrganizations, doctors, pendingDoctors, users, appointments, revenue, subscriptions] = await Promise.all([
    prisma.organization.count({ where: { status: 'APPROVED' } }),
    prisma.organization.count({ where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFO_REQUIRED'] } } }),
    prisma.doctorProfile.count({ where: { verificationStatus: 'VERIFIED' } }),
    prisma.doctorProfile.count({ where: { verificationStatus: { in: ['SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFO_REQUIRED'] } } }),
    prisma.user.count({ where: { status: 'ACTIVE' } }),
    prisma.appointment.count(),
    prisma.payment.aggregate({ where: { status: 'SUCCEEDED' }, _sum: { amount: true } }),
    prisma.subscription.count({ where: { status: 'ACTIVE' } }),
  ]);

  return {
    organizations,
    pendingOrganizations,
    doctors,
    pendingDoctors,
    users,
    appointments,
    revenue: Number(revenue._sum.amount ?? 0),
    subscriptions,
  };
}

export async function listOrganizationPatients(organizationId: string, input: { q?: string; page?: number; pageSize?: number }) {
  const page = Math.max(1, input.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, input.pageSize ?? 20));
  const where: Prisma.OrganizationPatientWhereInput = {
    organizationId,
    ...(input.q
      ? {
          OR: [
            { fileNumber: { contains: input.q, mode: 'insensitive' } },
            { patientProfile: { user: { name: { contains: input.q, mode: 'insensitive' } } } },
            { patientProfile: { user: { phone: { contains: input.q } } } },
          ],
        }
      : {}),
  };
  const [items, total] = await Promise.all([
    prisma.organizationPatient.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        patientProfile: {
          include: { user: { select: { id: true, name: true, email: true, phone: true, avatarFileId: true } } },
        },
        _count: { select: { appointments: true, encounters: true } },
      },
    }),
    prisma.organizationPatient.count({ where }),
  ]);
  return { items, total, page, pageSize, pages: Math.ceil(total / pageSize) };
}

export async function listOrganizationStaff(organizationId: string) {
  return prisma.membership.findMany({
    where: { organizationId, status: { in: ['ACTIVE', 'INVITED'] } },
    orderBy: { createdAt: 'asc' },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, avatarFileId: true, status: true } },
      roles: { include: { role: { select: { key: true, name: true } } } },
    },
  });
}

export async function listOrganizationAppointments(organizationId: string, input: { from?: string; to?: string; status?: string } = {}) {
  const from = input.from ? new Date(input.from) : new Date();
  from.setHours(0, 0, 0, 0);
  const to = input.to ? new Date(input.to) : new Date(from);
  to.setDate(to.getDate() + 14);

  return prisma.appointment.findMany({
    where: {
      organizationId,
      startAt: { gte: from, lte: to },
      ...(input.status ? { status: input.status as never } : {}),
    },
    orderBy: { startAt: 'asc' },
    include: {
      organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true, phone: true } } } } } },
      doctorProfile: { include: { user: { select: { name: true } } } },
      service: { select: { name: true } },
      branch: { select: { name: true } },
    },
  });
}

export async function listVerificationQueues() {
  const [organizations, doctors] = await Promise.all([
    prisma.organization.findMany({
      where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFO_REQUIRED'] } },
      orderBy: { updatedAt: 'asc' },
      include: { verificationDocuments: true, _count: { select: { branches: true } } },
    }),
    prisma.doctorProfile.findMany({
      where: { verificationStatus: { in: ['SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFO_REQUIRED'] } },
      orderBy: { updatedAt: 'asc' },
      include: { user: { select: { name: true, email: true, phone: true } }, verificationDocuments: true },
    }),
  ]);
  return { organizations, doctors };
}

export async function listPlans() {
  return prisma.plan.findMany({ where: { isActive: true }, orderBy: { priceMonthly: 'asc' } });
}

export async function listAdCampaigns(organizationId?: string) {
  return prisma.adCampaign.findMany({
    where: organizationId ? { organizationId } : undefined,
    orderBy: { createdAt: 'desc' },
    include: {
      organization: { select: { name: true, slug: true } },
      doctorProfile: { include: { user: { select: { name: true } } } },
      _count: { select: { impressions: true, clicks: true } },
    },
  });
}

export async function listAuditLogs(input: { organizationId?: string; page?: number; pageSize?: number } = {}) {
  const page = Math.max(1, input.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, input.pageSize ?? 25));
  const where = input.organizationId ? { organizationId: input.organizationId } : {};
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        actor: { select: { name: true, email: true } },
        organization: { select: { name: true } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);
  return { items, total, page, pageSize, pages: Math.ceil(total / pageSize) };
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

  const [service, organization, doctorOrg, orgPatient] = await Promise.all([
    prisma.organizationService.findFirst({
      where: { id: input.serviceId, organizationId: input.organizationId, isActive: true },
    }),
    prisma.organization.findFirst({
      where: { id: input.organizationId, status: 'APPROVED' },
      select: { id: true, timezone: true },
    }),
    prisma.doctorOrganization.findFirst({
      where: { doctorProfileId: input.doctorProfileId, organizationId: input.organizationId, status: 'ACTIVE' },
      select: { id: true, branchId: true },
    }),
    prisma.organizationPatient.findFirst({
      where: { id: input.organizationPatientId, organizationId: input.organizationId },
      select: { id: true },
    }),
  ]);

  if (!organization) throw new Error('ORGANIZATION_NOT_FOUND');
  if (!service) throw new Error('SERVICE_NOT_FOUND');
  if (!doctorOrg) throw new Error('DOCTOR_NOT_IN_ORGANIZATION');
  if (doctorOrg.branchId && doctorOrg.branchId !== input.branchId) {
    throw new Error('DOCTOR_NOT_IN_BRANCH');
  }
  if (!orgPatient) throw new Error('PATIENT_NOT_IN_ORGANIZATION');

  // The client picks a slot from the availability endpoint, but the server
  // re-checks it so a crafted request cannot create an out-of-hours booking.
  const availability = await getAvailableSlots({
    organizationId: input.organizationId,
    branchId: input.branchId,
    doctorProfileId: input.doctorProfileId,
    date: startAt.toISOString(),
    serviceDurationMinutes: service.durationMinutes,
    timeZone: organization.timezone,
  });
  const requestedStart = startAt.getTime();
  const slotIsOpen = availability.slots.some(
    (slot) => Math.abs(new Date(slot.startAt).getTime() - requestedStart) < 60_000,
  );
  if (!slotIsOpen) throw new Error('SLOT_UNAVAILABLE');

  const endAt = new Date(startAt.getTime() + service.durationMinutes * 60_000);

  return prisma.$transaction(
    async (tx) => {
      const conflict = await tx.appointment.findFirst({
        where: {
          doctorProfileId: input.doctorProfileId,
          status: { notIn: ['CANCELLED', 'NO_SHOW', 'RESCHEDULED'] },
          startAt: { lt: endAt },
          endAt: { gt: startAt },
        },
      });
      if (conflict) throw new Error('SLOT_CONFLICT');

      return tx.appointment.create({
        data: {
          organizationId: input.organizationId,
          branchId: input.branchId,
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
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function getAvailableSlots(input: {
  organizationId: string;
  branchId?: string;
  doctorProfileId: string;
  date: string;
  serviceDurationMinutes?: number;
  timeZone?: string;
}) {
  const organization = input.timeZone
    ? null
    : await prisma.organization.findUnique({
        where: { id: input.organizationId },
        select: { timezone: true },
      });
  const timeZone = input.timeZone || organization?.timezone || 'Asia/Aden';
  const dateKey = parseDateKey(input.date) ? input.date : zonedDateKey(input.date, timeZone);
  const dayOfWeek = weekdayForDateKey(dateKey);
  if (dayOfWeek === null) return { dateKey, timeZone, slots: [] as Array<{ startAt: string; endAt: string }> };

  const duration = Math.max(5, input.serviceDurationMinutes ?? 30);
  const availability = await prisma.doctorAvailability.findMany({
    where: {
      organizationId: input.organizationId,
      doctorProfileId: input.doctorProfileId,
      dayOfWeek,
      isActive: true,
      ...(input.branchId ? { OR: [{ branchId: input.branchId }, { branchId: null }] } : {}),
    },
    orderBy: { startTime: 'asc' },
  });
  if (!availability.length) return { dateKey, timeZone, slots: [] as Array<{ startAt: string; endAt: string }> };

  const { start: dayStart, end: dayEnd } = zonedDayRange(dateKey, timeZone);
  const appointments = await prisma.appointment.findMany({
    where: {
      organizationId: input.organizationId,
      doctorProfileId: input.doctorProfileId,
      startAt: { gte: dayStart, lt: dayEnd },
      status: { notIn: ['CANCELLED', 'NO_SHOW', 'RESCHEDULED'] },
    },
    select: { startAt: true, endAt: true },
  });

  const parsed = parseDateKey(dateKey);
  if (!parsed) return { dateKey, timeZone, slots: [] as Array<{ startAt: string; endAt: string }> };
  const now = Date.now();
  const slots = new Map<string, { startAt: string; endAt: string }>();

  for (const window of availability) {
    const [startHour, startMinute] = window.startTime.split(':').map(Number);
    const [endHour, endMinute] = window.endTime.split(':').map(Number);
    let cursor = wallClockToUtc(parsed.year, parsed.month, parsed.day, startHour, startMinute, timeZone);
    const limit = wallClockToUtc(parsed.year, parsed.month, parsed.day, endHour, endMinute, timeZone);

    while (cursor.getTime() + duration * 60_000 <= limit.getTime()) {
      const slotEnd = new Date(cursor.getTime() + duration * 60_000);
      const overlap = appointments.some(
        (appointment) => appointment.startAt < slotEnd && appointment.endAt > cursor,
      );
      if (!overlap && cursor.getTime() > now) {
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

export * from './clinical/types';
export * from './clinical/renal';
export * from './clinical/labs';
export * from './clinical/medication-safety';
export * from './clinical/cds';
export * from './clinical/calculators';
export * from './clinical/hospital-flow';
export * from './clinical/quality-safety';
export * from './flow-data';
export * from './quality-data';
