import { prisma, Prisma } from '@nabd/db';
import {
  formatDateInZone,
  formatTimeInZone,
  parseDateKey,
  wallClockToUtc,
  weekdayForDateKey,
  zonedDateKey,
  zonedDayRange,
} from './time';

export * from './time';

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
  /** Mandatory security/clinical actions fail loudly if the audit event cannot be saved. */
  mandatory?: boolean;
};

const MANDATORY_AUDIT_PREFIXES = [
  'clinical.knowledge.',
  'clinical.reviewer_credential.',
  'emergency.',
  'consent.',
  'ai.phi_consent',
  'auth.mfa',
  'admin.',
  'staff.',
  'permission.',
];

export async function writeAudit(input: AuditInput) {
  const isMandatory = input.mandatory ?? MANDATORY_AUDIT_PREFIXES.some((prefix) => input.action.startsWith(prefix));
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
    console.error('[audit] failed to persist audit event', {
      action: input.action,
      entity: input.entity,
      mandatory: isMandatory,
      error: error instanceof Error ? error.message : String(error),
    });
    if (isMandatory) {
      throw new Error(`MANDATORY_AUDIT_FAILED:${input.action}`);
    }
  }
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
    isPublished: true,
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
      ? { organizations: { some: { organizationId: input.organizationId, status: 'ACTIVE', branchId: { not: null }, organization: { status: 'APPROVED', isPublished: true } } } }
      : { organizations: { some: { status: 'ACTIVE', branchId: { not: null }, branch: { isActive: true }, organization: { status: 'APPROVED', isPublished: true } } } }),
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
          where: {
            status: 'ACTIVE',
            branchId: { not: null },
            branch: { isActive: true },
            organization: { status: 'APPROVED', isPublished: true },
          },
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
        where: {
          status: 'ACTIVE',
          branchId: { not: null },
          branch: { isActive: true },
          organization: { status: 'APPROVED', isPublished: true },
        },
        orderBy: { createdAt: 'asc' },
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
                select: { id: true, name: true, city: true, address: true, timezone: true },
              },
            },
          },
          branch: { select: { id: true, name: true, city: true, address: true, timezone: true } },
          authorizedServices: {
            where: { isActive: true, service: { isActive: true, isBookable: true } },
            include: {
              service: {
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
        },
      },
      availabilities: {
        where: { isActive: true, isApproved: true },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      },
    },
  });
}

export async function getOrganizationBySlug(slug: string) {
  return prisma.organization.findFirst({
    where: { slug, status: 'APPROVED', isPublished: true },
    include: {
      branches: { where: { isActive: true }, orderBy: { isPrimary: 'desc' } },
      departments: { where: { isActive: true }, orderBy: { name: 'asc' } },
      services: { where: { isActive: true, isBookable: true }, orderBy: { name: 'asc' } },
      doctorOrganizations: {
        where: { status: 'ACTIVE', branchId: { not: null } },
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

export * from './scheduling';
export * from './affiliations';
export * from './clinical/types';
export * from './clinical/renal';
export * from './clinical/labs';
export * from './clinical/medication-safety';
export * from './clinical/knowledge-review';
export * from './clinical/medication-safety-knowledge';
export * from './clinical/cds';
export * from './clinical/calculators';
export * from './outbox';
export * from './clinical/reference-library';
export * from './clinical/hospital-flow';
export * from './clinical/quality-safety';
export * from './flow-data';
export * from './quality-data';
