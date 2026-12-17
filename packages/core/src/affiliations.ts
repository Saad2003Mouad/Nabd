import { randomUUID } from 'node:crypto';
import { prisma, Prisma, type AffiliationStatus } from '@nabd/db';

type DbClient = Prisma.TransactionClient;

const ORG_PERMISSIONS = [
  ['org:read', 'organization'],
  ['org:write', 'organization'],
  ['patients:read', 'patients'],
  ['patients:write', 'patients'],
  ['appointments:read', 'appointments'],
  ['appointments:write', 'appointments'],
  ['queue:read', 'queue'],
  ['queue:write', 'queue'],
  ['clinical:read', 'clinical'],
  ['clinical:write', 'clinical'],
  ['prescriptions:read', 'prescriptions'],
  ['prescriptions:write', 'prescriptions'],
  ['labs:read', 'labs'],
  ['labs:write', 'labs'],
  ['imaging:read', 'imaging'],
  ['imaging:write', 'imaging'],
  ['inventory:read', 'inventory'],
  ['inventory:write', 'inventory'],
  ['finance:read', 'finance'],
  ['finance:write', 'finance'],
  ['staff:read', 'staff'],
  ['staff:write', 'staff'],
  ['settings:read', 'settings'],
  ['settings:write', 'settings'],
  ['reports:read', 'reports'],
  ['audit:read', 'audit'],
  ['ads:read', 'ads'],
  ['ads:write', 'ads'],
] as const;

const ALL_PERMISSION_KEYS = ORG_PERMISSIONS.map(([key]) => key);

const ORG_ROLE_BLUEPRINTS: Array<{ key: string; name: string; grants: string[] }> = [
  { key: 'ORG_OWNER', name: 'مالك المؤسسة', grants: [...ALL_PERMISSION_KEYS] },
  {
    key: 'ORG_ADMIN',
    name: 'مدير المؤسسة',
    grants: [
      'org:read', 'org:write', 'patients:read', 'patients:write', 'appointments:read',
      'appointments:write', 'queue:read', 'queue:write', 'clinical:read', 'inventory:read',
      'inventory:write', 'finance:read', 'staff:read', 'staff:write', 'settings:read',
      'settings:write', 'reports:read', 'audit:read', 'ads:read', 'ads:write',
    ],
  },
  {
    key: 'DOCTOR',
    name: 'طبيب',
    grants: [
      'patients:read', 'appointments:read', 'appointments:write', 'queue:read', 'clinical:read',
      'clinical:write', 'prescriptions:read', 'prescriptions:write', 'labs:read', 'labs:write',
      'imaging:read', 'imaging:write', 'reports:read',
    ],
  },
  {
    key: 'RECEPTIONIST',
    name: 'استقبال',
    grants: [
      'patients:read', 'patients:write', 'appointments:read', 'appointments:write', 'queue:read',
      'queue:write', 'finance:read',
    ],
  },
  {
    key: 'NURSE',
    name: 'ممرض',
    grants: ['patients:read', 'appointments:read', 'queue:read', 'queue:write', 'clinical:read', 'clinical:write'],
  },
  {
    key: 'ACCOUNTANT',
    name: 'محاسب',
    grants: ['finance:read', 'finance:write', 'reports:read', 'patients:read'],
  },
];

const LIVE_AFFILIATION_STATUSES: AffiliationStatus[] = [
  'REQUESTED',
  'INVITED',
  'PENDING_VERIFICATION',
  'ACTIVE',
  'SUSPENDED',
];

export async function ensureOrganizationRoles(tx: DbClient, organizationId: string) {
  for (const [key, module] of ORG_PERMISSIONS) {
    await tx.permission.upsert({
      where: { key },
      update: { module },
      create: { key, module },
    });
  }
  const permissions = await tx.permission.findMany({
    where: { key: { in: [...ALL_PERMISSION_KEYS] } },
    select: { id: true, key: true },
  });
  const permissionIdByKey = new Map(permissions.map((permission) => [permission.key, permission.id]));

  for (const blueprint of ORG_ROLE_BLUEPRINTS) {
    const existing = await tx.role.findFirst({
      where: { organizationId, key: blueprint.key },
      select: { id: true },
    });
    const role = existing
      ? await tx.role.update({
          where: { id: existing.id },
          data: { name: blueprint.name, isSystem: true },
        })
      : await tx.role.create({
          data: { organizationId, key: blueprint.key, name: blueprint.name, isSystem: true },
        });
    await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
    const permissionRows = blueprint.grants
      .map((key) => permissionIdByKey.get(key))
      .filter((id): id is string => Boolean(id));
    if (permissionRows.length) {
      await tx.rolePermission.createMany({
        data: permissionRows.map((permissionId) => ({ roleId: role.id, permissionId })),
      });
    }
  }
}

function slugBase(name: string, fallback: string) {
  const ascii = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const base = (ascii || fallback).slice(0, 48);
  return base.length >= 3 ? base : fallback;
}

async function uniqueOrganizationSlug(tx: DbClient, name: string, fallback: string) {
  const base = slugBase(name, fallback);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${randomUUID().slice(0, 6)}`;
    const existing = await tx.organization.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!existing) return candidate;
  }
  return `${fallback}-${randomUUID().slice(0, 12)}`;
}

function activationStatus(input: {
  doctorConsentedAt: Date | null;
  organizationApprovedAt: Date | null;
  doctorVerified: boolean;
  organizationApproved: boolean;
  branchActive: boolean;
}): AffiliationStatus {
  if (
    input.doctorConsentedAt &&
    input.organizationApprovedAt &&
    input.doctorVerified &&
    input.organizationApproved &&
    input.branchActive
  ) {
    return 'ACTIVE';
  }
  return 'PENDING_VERIFICATION';
}

/**
 * Moves pending affiliations to ACTIVE once both sides have consented, the
 * doctor's independent licence is VERIFIED, the organization is APPROVED, and
 * the branch is active. Called after admin verification decisions.
 */
export async function promoteEligibleAffiliations(
  tx: DbClient,
  where: { doctorProfileId?: string; organizationId?: string },
) {
  const pending = await tx.doctorOrganization.findMany({
    where: {
      ...where,
      status: { in: ['PENDING_VERIFICATION', 'REQUESTED', 'INVITED'] },
    },
    include: {
      doctorProfile: { select: { verificationStatus: true } },
      organization: { select: { status: true } },
      branch: { select: { isActive: true } },
    },
  });
  const activated: string[] = [];
  for (const affiliation of pending) {
    if (!affiliation.doctorConsentedAt || !affiliation.organizationApprovedAt) continue;
    const next = activationStatus({
      doctorConsentedAt: affiliation.doctorConsentedAt,
      organizationApprovedAt: affiliation.organizationApprovedAt,
      doctorVerified: affiliation.doctorProfile.verificationStatus === 'VERIFIED',
      organizationApproved: affiliation.organization.status === 'APPROVED',
      branchActive: affiliation.branch?.isActive === true,
    });
    if (next === 'ACTIVE') {
      await tx.doctorOrganization.update({
        where: { id: affiliation.id },
        data: { status: 'ACTIVE' },
      });
      activated.push(affiliation.id);
    } else if (affiliation.status !== 'PENDING_VERIFICATION') {
      await tx.doctorOrganization.update({
        where: { id: affiliation.id },
        data: { status: 'PENDING_VERIFICATION' },
      });
    }
  }
  return activated;
}

async function notifyOrgMembers(
  tx: DbClient,
  organizationId: string,
  notification: { title: string; body: string; href: string; type: string },
) {
  const members = await tx.membership.findMany({
    where: { organizationId, status: 'ACTIVE' },
    select: { userId: true },
  });
  const uniqueUserIds = Array.from(new Set(members.map((member) => member.userId)));
  if (!uniqueUserIds.length) return;
  await tx.notification.createMany({
    data: uniqueUserIds.map((userId) => ({
      userId,
      organizationId,
      type: notification.type,
      title: notification.title,
      body: notification.body,
      data: { href: notification.href },
    })),
  });
}

export async function requestAffiliationAsDoctor(input: {
  doctorProfileId: string;
  userId: string;
  organizationId: string;
  branchId: string;
  employmentType?: string;
  message?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const organization = await tx.organization.findFirst({
      where: { id: input.organizationId, status: 'APPROVED' },
      select: { id: true, name: true },
    });
    if (!organization) throw new Error('ORGANIZATION_NOT_FOUND');

    const branch = await tx.organizationBranch.findFirst({
      where: { id: input.branchId, organizationId: organization.id, isActive: true },
      select: { id: true, name: true },
    });
    if (!branch) throw new Error('BRANCH_NOT_FOUND');

    const duplicate = await tx.doctorOrganization.findFirst({
      where: {
        doctorProfileId: input.doctorProfileId,
        organizationId: organization.id,
        branchId: branch.id,
        status: { in: LIVE_AFFILIATION_STATUSES },
      },
      select: { id: true, status: true },
    });
    if (duplicate) throw new Error('AFFILIATION_EXISTS');

    const affiliation = await tx.doctorOrganization.create({
      data: {
        doctorProfileId: input.doctorProfileId,
        organizationId: organization.id,
        branchId: branch.id,
        status: 'REQUESTED',
        employmentType: input.employmentType?.trim() || null,
        requestMessage: input.message?.trim() || null,
        requestedById: input.userId,
        doctorConsentedAt: new Date(),
      },
      include: {
        organization: { select: { id: true, name: true, slug: true } },
        branch: { select: { id: true, name: true, city: true } },
      },
    });

    await notifyOrgMembers(tx, organization.id, {
      type: 'AFFILIATION_REQUEST',
      title: 'طلب انضمام طبيب جديد',
      body: `${branch.name} · ${organization.name}`,
      href: '/org/affiliations',
    });

    return affiliation;
  });
}

export async function inviteDoctorToOrganization(input: {
  organizationId: string;
  actorUserId: string;
  doctorProfileId: string;
  branchId: string;
  employmentType?: string;
  message?: string;
  serviceIds?: string[];
}) {
  return prisma.$transaction(async (tx) => {
    const organization = await tx.organization.findFirst({
      where: { id: input.organizationId, status: 'APPROVED' },
      select: { id: true, name: true },
    });
    if (!organization) throw new Error('ORGANIZATION_NOT_APPROVED');

    const branch = await tx.organizationBranch.findFirst({
      where: { id: input.branchId, organizationId: organization.id, isActive: true },
      select: { id: true, name: true },
    });
    if (!branch) throw new Error('BRANCH_NOT_FOUND');

    const doctor = await tx.doctorProfile.findUnique({
      where: { id: input.doctorProfileId },
      select: { id: true, userId: true, user: { select: { name: true } } },
    });
    if (!doctor) throw new Error('DOCTOR_NOT_FOUND');

    const duplicate = await tx.doctorOrganization.findFirst({
      where: {
        doctorProfileId: doctor.id,
        organizationId: organization.id,
        branchId: branch.id,
        status: { in: LIVE_AFFILIATION_STATUSES },
      },
      select: { id: true },
    });
    if (duplicate) throw new Error('AFFILIATION_EXISTS');

    const affiliation = await tx.doctorOrganization.create({
      data: {
        doctorProfileId: doctor.id,
        organizationId: organization.id,
        branchId: branch.id,
        status: 'INVITED',
        employmentType: input.employmentType?.trim() || null,
        requestMessage: input.message?.trim() || null,
        requestedById: input.actorUserId,
        organizationApprovedAt: new Date(),
      },
      include: {
        organization: { select: { id: true, name: true, slug: true } },
        branch: { select: { id: true, name: true, city: true } },
        doctorProfile: { select: { id: true, userId: true, user: { select: { name: true } } } },
      },
    });

    if (input.serviceIds?.length) {
      await replaceAffiliationServices(tx, organization.id, affiliation.id, input.serviceIds);
    }

    await tx.notification.create({
      data: {
        userId: doctor.userId,
        organizationId: organization.id,
        type: 'AFFILIATION_INVITE',
        title: 'دعوة انضمام من مؤسسة صحية',
        body: `${organization.name} · ${branch.name}`,
        data: { href: '/doctor/affiliations' },
      },
    });

    return affiliation;
  });
}

async function replaceAffiliationServices(
  tx: DbClient,
  organizationId: string,
  affiliationId: string,
  serviceIds: string[],
) {
  const uniqueIds = Array.from(new Set(serviceIds));
  if (uniqueIds.length) {
    const services = await tx.organizationService.findMany({
      where: { id: { in: uniqueIds }, organizationId, isActive: true, isBookable: true },
      select: { id: true },
    });
    if (services.length !== uniqueIds.length) throw new Error('SERVICE_NOT_FOUND');
    await tx.doctorOrganizationService.deleteMany({
      where: { doctorOrganizationId: affiliationId, serviceId: { notIn: uniqueIds } },
    });
    for (const serviceId of uniqueIds) {
      await tx.doctorOrganizationService.upsert({
        where: {
          doctorOrganizationId_serviceId: {
            doctorOrganizationId: affiliationId,
            serviceId,
          },
        },
        update: { isActive: true },
        create: { doctorOrganizationId: affiliationId, serviceId, isActive: true },
      });
    }
  } else {
    await tx.doctorOrganizationService.deleteMany({ where: { doctorOrganizationId: affiliationId } });
  }
}

export async function setAffiliationServices(input: {
  organizationId: string;
  affiliationId: string;
  serviceIds: string[];
}) {
  return prisma.$transaction(async (tx) => {
    const affiliation = await tx.doctorOrganization.findFirst({
      where: { id: input.affiliationId, organizationId: input.organizationId },
      select: { id: true, status: true },
    });
    if (!affiliation) throw new Error('NOT_FOUND');
    if (['REJECTED', 'ENDED'].includes(affiliation.status)) throw new Error('AFFILIATION_NOT_ACTIVE');
    await replaceAffiliationServices(tx, input.organizationId, affiliation.id, input.serviceIds);
    return tx.doctorOrganizationService.findMany({
      where: { doctorOrganizationId: affiliation.id, isActive: true },
      include: { service: { select: { id: true, code: true, name: true, durationMinutes: true, price: true, currency: true } } },
      orderBy: { createdAt: 'asc' },
    });
  });
}

export type AffiliationAction =
  | 'APPROVE'
  | 'REJECT'
  | 'ACCEPT'
  | 'DECLINE'
  | 'WITHDRAW'
  | 'SUSPEND'
  | 'REACTIVATE'
  | 'END';

export type AffiliationActor =
  | { kind: 'DOCTOR'; userId: string; doctorProfileId: string }
  | { kind: 'ORG'; userId: string; organizationId: string };

const ACTION_NOTIFICATION_COPY: Record<AffiliationAction, { doctorTitle: string; orgTitle: string }> = {
  APPROVE: { doctorTitle: 'تمت موافقة المؤسسة على طلب الانضمام', orgTitle: 'تم قبول الانضمام' },
  REJECT: { doctorTitle: 'تم رفض طلب الانضمام', orgTitle: 'تم رفض الدعوة' },
  ACCEPT: { doctorTitle: 'تم قبول دعوة الانضمام', orgTitle: 'وافق الطبيب على دعوة الانضمام' },
  DECLINE: { doctorTitle: 'تم رفض دعوة الانضمام', orgTitle: 'رفض الطبيب دعوة الانضمام' },
  WITHDRAW: { doctorTitle: 'تم سحب طلب الانضمام', orgTitle: 'سحب الطبيب طلب الانضمام' },
  SUSPEND: { doctorTitle: 'تم إيقاف الارتباط مؤقتًا', orgTitle: 'تم إيقاف ارتباط الطبيب' },
  REACTIVATE: { doctorTitle: 'تمت إعادة تفعيل الارتباط', orgTitle: 'تمت إعادة تفعيل ارتباط الطبيب' },
  END: { doctorTitle: 'تم إنهاء الارتباط بالمؤسسة', orgTitle: 'تم إنهاء ارتباط الطبيب' },
};

export async function applyAffiliationAction(input: {
  affiliationId: string;
  actor: AffiliationActor;
  action: AffiliationAction;
  note?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const affiliation = await tx.doctorOrganization.findUnique({
      where: { id: input.affiliationId },
      include: {
        doctorProfile: { select: { id: true, userId: true, verificationStatus: true } },
        organization: { select: { id: true, name: true, status: true } },
        branch: { select: { id: true, isActive: true, name: true } },
      },
    });
    if (!affiliation) throw new Error('NOT_FOUND');

    const now = new Date();
    const note = input.note?.trim() || null;
    const data: Prisma.DoctorOrganizationUpdateInput = {
      respondedById: input.actor.userId,
      respondedAt: now,
    };
    let nextStatus: AffiliationStatus = affiliation.status;

    if (input.actor.kind === 'DOCTOR') {
      if (affiliation.doctorProfileId !== input.actor.doctorProfileId) throw new Error('FORBIDDEN');
      if (input.action === 'ACCEPT') {
        if (affiliation.status !== 'INVITED') throw new Error('INVALID_STATE');
        if (note) data.decisionNote = note;
        data.doctorConsentedAt = now;
        nextStatus = activationStatus({
          doctorConsentedAt: now,
          organizationApprovedAt: affiliation.organizationApprovedAt,
          doctorVerified: affiliation.doctorProfile.verificationStatus === 'VERIFIED',
          organizationApproved: affiliation.organization.status === 'APPROVED',
          branchActive: affiliation.branch?.isActive === true,
        });
      } else if (input.action === 'DECLINE') {
        if (affiliation.status !== 'INVITED') throw new Error('INVALID_STATE');
        data.decisionNote = note;
        nextStatus = 'REJECTED';
      } else if (input.action === 'WITHDRAW') {
        if (affiliation.status !== 'REQUESTED') throw new Error('INVALID_STATE');
        data.decisionNote = note;
        nextStatus = 'ENDED';
      } else if (input.action === 'END') {
        if (!['ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED', 'INVITED'].includes(affiliation.status)) {
          throw new Error('INVALID_STATE');
        }
        data.decisionNote = note;
        nextStatus = 'ENDED';
      } else {
        throw new Error('ACTION_NOT_ALLOWED');
      }
    } else {
      if (affiliation.organizationId !== input.actor.organizationId) throw new Error('FORBIDDEN');
      if (input.action === 'APPROVE') {
        if (affiliation.status !== 'REQUESTED') throw new Error('INVALID_STATE');
        if (note) data.decisionNote = note;
        data.organizationApprovedAt = now;
        nextStatus = activationStatus({
          doctorConsentedAt: affiliation.doctorConsentedAt,
          organizationApprovedAt: now,
          doctorVerified: affiliation.doctorProfile.verificationStatus === 'VERIFIED',
          organizationApproved: affiliation.organization.status === 'APPROVED',
          branchActive: affiliation.branch?.isActive === true,
        });
      } else if (input.action === 'REJECT') {
        if (affiliation.status !== 'REQUESTED') throw new Error('INVALID_STATE');
        data.decisionNote = note;
        nextStatus = 'REJECTED';
      } else if (input.action === 'SUSPEND') {
        if (!['ACTIVE', 'PENDING_VERIFICATION'].includes(affiliation.status)) throw new Error('INVALID_STATE');
        if (note) data.decisionNote = note;
        nextStatus = 'SUSPENDED';
      } else if (input.action === 'REACTIVATE') {
        if (affiliation.status !== 'SUSPENDED') throw new Error('INVALID_STATE');
        if (note) data.decisionNote = note;
        nextStatus = activationStatus({
          doctorConsentedAt: affiliation.doctorConsentedAt,
          organizationApprovedAt: affiliation.organizationApprovedAt,
          doctorVerified: affiliation.doctorProfile.verificationStatus === 'VERIFIED',
          organizationApproved: affiliation.organization.status === 'APPROVED',
          branchActive: affiliation.branch?.isActive === true,
        });
      } else if (input.action === 'END') {
        if (!['ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED', 'REQUESTED', 'INVITED'].includes(affiliation.status)) {
          throw new Error('INVALID_STATE');
        }
        data.decisionNote = note;
        nextStatus = 'ENDED';
      } else {
        throw new Error('ACTION_NOT_ALLOWED');
      }
    }

    data.status = nextStatus;
    const updated = await tx.doctorOrganization.update({
      where: { id: affiliation.id },
      data,
      include: {
        organization: { select: { id: true, name: true, slug: true } },
        branch: { select: { id: true, name: true, city: true } },
        doctorProfile: { select: { id: true, userId: true, user: { select: { name: true } } } },
      },
    });

    const copy = ACTION_NOTIFICATION_COPY[input.action];
    const body = note || `${updated.organization.name}${updated.branch ? ` · ${updated.branch.name}` : ''}`;
    if (input.actor.kind === 'ORG') {
      await tx.notification.create({
        data: {
          userId: affiliation.doctorProfile.userId,
          organizationId: affiliation.organizationId,
          type: 'AFFILIATION_UPDATE',
          title: copy.doctorTitle,
          body,
          data: { href: '/doctor/affiliations' },
        },
      });
    } else {
      await notifyOrgMembers(tx, affiliation.organizationId, {
        type: 'AFFILIATION_UPDATE',
        title: copy.orgTitle,
        body,
        href: '/org/affiliations',
      });
    }

    return updated;
  });
}

export type DoctorOnboardData = {
  passwordHash: string;
  fullName: string;
  email: string;
  phone: string;
  locale: 'ar' | 'en';
  licenseNumber: string;
  licenseCountry: string;
  licenseExpiry?: string;
  specialties: string[];
  yearsOfExperience: number;
  bio?: string;
  languages: string[];
  city?: string;
  documentsNote?: string;
  ownClinic: boolean;
  clinic?: {
    name: string;
    legalName?: string;
    city: string;
    address?: string;
    phone?: string;
    licenseNumber: string;
    description?: string;
    documentsNote?: string;
  };
  affiliationRequests: Array<{ organizationId: string; branchId: string; message?: string }>;
};

export async function onboardDoctorAccount(input: DoctorOnboardData) {
  return prisma.$transaction(async (tx) => {
    const [emailTaken, phoneTaken] = await Promise.all([
      tx.user.findUnique({ where: { email: input.email }, select: { id: true } }),
      tx.user.findUnique({ where: { phone: input.phone }, select: { id: true } }),
    ]);
    if (emailTaken) throw new Error('EMAIL_IN_USE');
    if (phoneTaken) throw new Error('PHONE_IN_USE');

    for (const request of input.affiliationRequests) {
      const organization = await tx.organization.findFirst({
        where: { id: request.organizationId, status: 'APPROVED' },
        select: { id: true },
      });
      if (!organization) throw new Error('ORGANIZATION_NOT_FOUND');
      const branch = await tx.organizationBranch.findFirst({
        where: { id: request.branchId, organizationId: organization.id, isActive: true },
        select: { id: true },
      });
      if (!branch) throw new Error('BRANCH_NOT_FOUND');
    }

    const user = await tx.user.create({
      data: {
        email: input.email,
        phone: input.phone,
        name: input.fullName,
        passwordHash: input.passwordHash,
        locale: input.locale,
        status: 'ACTIVE',
      },
      select: { id: true, email: true, name: true, phone: true },
    });

    const doctorProfile = await tx.doctorProfile.create({
      data: {
        userId: user.id,
        licenseNumber: input.licenseNumber,
        licenseCountry: input.licenseCountry,
        licenseExpiry: input.licenseExpiry ? new Date(input.licenseExpiry) : null,
        verificationStatus: 'SUBMITTED',
        yearsOfExperience: input.yearsOfExperience,
        bio: input.bio?.trim() || null,
        specialties: input.specialties,
        languages: input.languages,
      },
      select: { id: true, verificationStatus: true },
    });

    await tx.verificationDocument.create({
      data: {
        doctorProfileId: doctorProfile.id,
        type: 'MEDICAL_LICENSE',
        status: 'PENDING',
        notes: input.documentsNote?.trim() || `رقم الترخيص: ${input.licenseNumber}`,
      },
    });

    let clinicSummary: { id: string; slug: string; name: string; status: string } | null = null;
    if (input.ownClinic && input.clinic) {
      const slug = await uniqueOrganizationSlug(tx, input.clinic.name, 'clinic');
      const organization = await tx.organization.create({
        data: {
          slug,
          name: input.clinic.name,
          legalName: input.clinic.legalName?.trim() || input.clinic.name,
          type: 'CLINIC',
          status: 'SUBMITTED',
          isPublished: false,
          countryCode: input.licenseCountry,
          city: input.clinic.city,
          timezone: 'Asia/Aden',
          currency: 'YER',
          email: input.email,
          phone: input.clinic.phone || input.phone,
          description: input.clinic.description?.trim() || null,
          licenseNumber: input.clinic.licenseNumber,
          createdById: user.id,
        },
        select: { id: true, slug: true, name: true, status: true },
      });
      const branch = await tx.organizationBranch.create({
        data: {
          organizationId: organization.id,
          name: input.clinic.name,
          code: 'MAIN',
          address: input.clinic.address?.trim() || null,
          city: input.clinic.city,
          countryCode: input.licenseCountry,
          phone: input.clinic.phone || input.phone,
          email: input.email,
          timezone: 'Asia/Aden',
          isPrimary: true,
          isActive: true,
        },
        select: { id: true },
      });
      await tx.verificationDocument.create({
        data: {
          organizationId: organization.id,
          type: 'MEDICAL_LICENSE',
          status: 'PENDING',
          notes: input.clinic.documentsNote?.trim() || `رقم ترخيص المنشأة: ${input.clinic.licenseNumber}`,
        },
      });
      await ensureOrganizationRoles(tx, organization.id);
      const ownerRole = await tx.role.findFirst({
        where: { organizationId: organization.id, key: 'ORG_OWNER' },
        select: { id: true },
      });
      const membership = await tx.membership.create({
        data: {
          userId: user.id,
          organizationId: organization.id,
          status: 'ACTIVE',
          title: 'مالك العيادة',
          joinedAt: new Date(),
        },
        select: { id: true },
      });
      if (ownerRole) {
        await tx.membershipRole.create({
          data: { membershipId: membership.id, roleId: ownerRole.id },
        });
      }
      await tx.doctorOrganization.create({
        data: {
          doctorProfileId: doctorProfile.id,
          organizationId: organization.id,
          branchId: branch.id,
          status: 'PENDING_VERIFICATION',
          employmentType: 'OWNER',
          requestedById: user.id,
          doctorConsentedAt: new Date(),
          organizationApprovedAt: new Date(),
          respondedById: user.id,
          respondedAt: new Date(),
        },
      });
      clinicSummary = organization;
    }

    const seen = new Set<string>();
    let requestCount = 0;
    for (const request of input.affiliationRequests) {
      const key = `${request.organizationId}:${request.branchId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const branch = await tx.organizationBranch.findFirst({
        where: { id: request.branchId, organizationId: request.organizationId, isActive: true },
        select: { id: true, organizationId: true },
      });
      if (!branch) continue;
      await tx.doctorOrganization.create({
        data: {
          doctorProfileId: doctorProfile.id,
          organizationId: branch.organizationId,
          branchId: branch.id,
          status: 'REQUESTED',
          requestedById: user.id,
          doctorConsentedAt: new Date(),
          requestMessage: request.message?.trim() || null,
        },
      });
      await notifyOrgMembers(tx, branch.organizationId, {
        type: 'AFFILIATION_REQUEST',
        title: 'طلب انضمام طبيب جديد',
        body: input.fullName,
        href: '/org/affiliations',
      });
      requestCount += 1;
    }

    return {
      user,
      doctorProfile,
      clinicOrganization: clinicSummary,
      affiliationRequests: requestCount,
    };
  });
}

export type OrganizationOnboardData = {
  passwordHash: string;
  name: string;
  legalName: string;
  type:
    | 'CLINIC'
    | 'HOSPITAL'
    | 'MEDICAL_CENTER'
    | 'LABORATORY'
    | 'IMAGING_CENTER'
    | 'PHARMACY'
    | 'REHAB_CENTER'
    | 'MENTAL_HEALTH_CENTER'
    | 'OTHER';
  countryCode: string;
  city: string;
  address?: string;
  email: string;
  phone: string;
  website?: string;
  description?: string;
  licenseNumber: string;
  ownerName: string;
  locale: 'ar' | 'en';
  documentsNote?: string;
};

export async function onboardOrganizationAccount(input: OrganizationOnboardData) {
  return prisma.$transaction(async (tx) => {
    const [emailTaken, phoneTaken] = await Promise.all([
      tx.user.findUnique({ where: { email: input.email }, select: { id: true } }),
      tx.user.findUnique({ where: { phone: input.phone }, select: { id: true } }),
    ]);
    if (emailTaken) throw new Error('EMAIL_IN_USE');
    if (phoneTaken) throw new Error('PHONE_IN_USE');

    const user = await tx.user.create({
      data: {
        email: input.email,
        phone: input.phone,
        name: input.ownerName,
        passwordHash: input.passwordHash,
        locale: input.locale,
        status: 'ACTIVE',
      },
      select: { id: true, email: true, name: true, phone: true },
    });

    const slug = await uniqueOrganizationSlug(tx, input.name, input.type.toLowerCase());
    const organization = await tx.organization.create({
      data: {
        slug,
        name: input.name,
        legalName: input.legalName,
        type: input.type,
        status: 'SUBMITTED',
        isPublished: false,
        countryCode: input.countryCode,
        city: input.city,
        timezone: 'Asia/Aden',
        currency: 'YER',
        defaultLocale: input.locale,
        email: input.email,
        phone: input.phone,
        website: input.website || null,
        description: input.description?.trim() || null,
        licenseNumber: input.licenseNumber,
        createdById: user.id,
      },
      select: { id: true, slug: true, name: true, status: true, type: true },
    });

    const branch = await tx.organizationBranch.create({
      data: {
        organizationId: organization.id,
        name: input.locale === 'ar' ? 'الفرع الرئيسي' : 'Main branch',
        code: 'MAIN',
        address: input.address?.trim() || null,
        city: input.city,
        countryCode: input.countryCode,
        phone: input.phone,
        email: input.email,
        timezone: 'Asia/Aden',
        isPrimary: true,
        isActive: true,
      },
      select: { id: true, name: true },
    });

    await tx.verificationDocument.create({
      data: {
        organizationId: organization.id,
        type: 'MEDICAL_LICENSE',
        status: 'PENDING',
        notes: input.documentsNote?.trim() || `رقم الترخيص: ${input.licenseNumber}`,
      },
    });

    await ensureOrganizationRoles(tx, organization.id);
    const ownerRole = await tx.role.findFirst({
      where: { organizationId: organization.id, key: 'ORG_OWNER' },
      select: { id: true },
    });
    const membership = await tx.membership.create({
      data: {
        userId: user.id,
        organizationId: organization.id,
        status: 'ACTIVE',
        title: 'مالك المؤسسة',
        joinedAt: new Date(),
      },
      select: { id: true },
    });
    if (ownerRole) {
      await tx.membershipRole.create({
        data: { membershipId: membership.id, roleId: ownerRole.id },
      });
    }

    return { user, organization, branch };
  });
}
