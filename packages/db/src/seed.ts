import { createHmac } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const SEED_DEMO = process.env.NABD_SEED_DEMO !== 'false';
const WORKSPACE_PASSWORD_SEED = process.env.NABD_WORKSPACE_PASSWORD_SEED?.trim();

/**
 * Named workspace accounts replace the old shared demo login. Each password is
 * derived from a long local secret so no reusable credential is committed to
 * the repository. Run `npm run db:provision` to print the current credentials.
 */
function workspacePassword(key: string) {
  if (!WORKSPACE_PASSWORD_SEED || WORKSPACE_PASSWORD_SEED.length < 24) {
    throw new Error(
      'NABD_WORKSPACE_PASSWORD_SEED must be set to at least 24 characters before seeding workspace accounts.',
    );
  }
  const body = createHmac('sha256', WORKSPACE_PASSWORD_SEED)
    .update(`nabd-workspace:${key}:v1`)
    .digest('base64url')
    .slice(0, 15);
  return `Nabd!${body}7`;
}

async function seedPlans() {
  const plans = [
    {
      key: 'starter',
      name: 'Starter',
      description: 'Small clinics starting their digital journey.',
      priceMonthly: 49,
      currency: 'USD',
      features: { ar: ['فرع واحد', '5 مستخدمين', '200 موعد شهريًا', 'دعم أساسي'], en: ['1 branch', '5 users', '200 appointments/month', 'Basic support'] },
    },
    {
      key: 'professional',
      name: 'Professional',
      description: 'Growing multi-doctor organizations.',
      priceMonthly: 129,
      currency: 'USD',
      features: { ar: ['3 فروع', '25 مستخدمًا', 'مواعيد غير محدودة', 'تقارير متقدمة', 'دعم أولوية'], en: ['3 branches', '25 users', 'Unlimited appointments', 'Advanced reports', 'Priority support'] },
    },
    {
      key: 'enterprise',
      name: 'Enterprise',
      description: 'Hospitals and large provider networks.',
      priceMonthly: 299,
      currency: 'USD',
      features: { ar: ['فروع غير محدودة', 'مستخدمون غير محدودين', 'تكاملات مخصصة', 'مدير حساب', 'SLA'], en: ['Unlimited branches', 'Unlimited users', 'Custom integrations', 'Account manager', 'SLA'] },
    },
  ];

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { key: plan.key },
      update: { name: plan.name, description: plan.description, priceMonthly: plan.priceMonthly, currency: plan.currency, features: plan.features },
      create: plan,
    });
  }
  console.log(`✓ Plans: ${plans.length}`);
}

async function seedPlatformSettings() {
  const settings = [
    { key: 'platform.name', value: { ar: 'نبض', en: 'NABD' } },
    { key: 'platform.default_locale', value: 'ar' },
    { key: 'platform.default_currency', value: 'YER' },
    { key: 'features.ai', value: false },
    { key: 'features.payments', value: false },
    { key: 'features.secure_storage', value: false },
    { key: 'features.telemedicine', value: false },
  ];
  for (const setting of settings) {
    await prisma.platformSetting.upsert({
      where: { key: setting.key },
      update: { value: setting.value },
      create: setting,
    });
  }
  console.log(`✓ Platform settings: ${settings.length}`);
}

async function seedPermissionsAndRoles(organizationId: string) {
  const permissions = [
    ['org:read', 'organization'], ['org:write', 'organization'],
    ['patients:read', 'patients'], ['patients:write', 'patients'],
    ['appointments:read', 'appointments'], ['appointments:write', 'appointments'],
    ['queue:read', 'queue'], ['queue:write', 'queue'],
    ['clinical:read', 'clinical'], ['clinical:write', 'clinical'],
    ['prescriptions:read', 'prescriptions'], ['prescriptions:write', 'prescriptions'],
    ['labs:read', 'labs'], ['labs:write', 'labs'],
    ['imaging:read', 'imaging'], ['imaging:write', 'imaging'],
    ['inventory:read', 'inventory'], ['inventory:write', 'inventory'],
    ['finance:read', 'finance'], ['finance:write', 'finance'],
    ['staff:read', 'staff'], ['staff:write', 'staff'],
    ['settings:read', 'settings'], ['settings:write', 'settings'],
    ['reports:read', 'reports'],
    ['audit:read', 'audit'],
    ['ads:read', 'ads'], ['ads:write', 'ads'],
  ] as const;

  for (const [key, module] of permissions) {
    await prisma.permission.upsert({
      where: { key },
      update: { module },
      create: { key, module },
    });
  }

  const roles: Array<{ key: string; name: string; grants: string[] }> = [
    { key: 'ORG_OWNER', name: 'مالك المؤسسة', grants: permissions.map(([key]) => key) },
    {
      key: 'ORG_ADMIN', name: 'مدير المؤسسة',
      grants: ['org:read', 'org:write', 'patients:read', 'patients:write', 'appointments:read', 'appointments:write', 'queue:read', 'queue:write', 'clinical:read', 'inventory:read', 'inventory:write', 'finance:read', 'staff:read', 'staff:write', 'settings:read', 'settings:write', 'reports:read', 'audit:read', 'ads:read', 'ads:write'],
    },
    {
      key: 'DOCTOR', name: 'طبيب',
      grants: ['patients:read', 'appointments:read', 'appointments:write', 'queue:read', 'clinical:read', 'clinical:write', 'prescriptions:read', 'prescriptions:write', 'labs:read', 'labs:write', 'imaging:read', 'imaging:write', 'reports:read'],
    },
    {
      key: 'RECEPTIONIST', name: 'استقبال',
      grants: ['patients:read', 'patients:write', 'appointments:read', 'appointments:write', 'queue:read', 'queue:write', 'finance:read'],
    },
    { key: 'NURSE', name: 'ممرض', grants: ['patients:read', 'appointments:read', 'queue:read', 'queue:write', 'clinical:read', 'clinical:write'] },
    { key: 'ACCOUNTANT', name: 'محاسب', grants: ['finance:read', 'finance:write', 'reports:read', 'patients:read'] },
  ];

  for (const role of roles) {
    const existing = await prisma.role.findFirst({ where: { organizationId, key: role.key } });
    const row = existing
      ? await prisma.role.update({ where: { id: existing.id }, data: { name: role.name } })
      : await prisma.role.create({ data: { organizationId, key: role.key, name: role.name, isSystem: true } });
    const permissionRows = await prisma.permission.findMany({ where: { key: { in: role.grants } }, select: { id: true } });
    await prisma.rolePermission.deleteMany({ where: { roleId: row.id } });
    if (permissionRows.length) {
      await prisma.rolePermission.createMany({ data: permissionRows.map((permission) => ({ roleId: row.id, permissionId: permission.id })) });
    }
  }

  const platformRoles = [
    { key: 'SUPER_ADMIN', name: 'مشرف المنصة', grants: permissions.map(([key]) => key) },
    { key: 'SUPPORT', name: 'الدعم', grants: ['org:read', 'patients:read', 'appointments:read', 'audit:read'] },
    { key: 'COMPLIANCE', name: 'الامتثال', grants: ['org:read', 'clinical:read', 'audit:read', 'staff:read'] },
    { key: 'FINANCE', name: 'المالية', grants: ['finance:read', 'reports:read', 'audit:read'] },
  ];
  for (const role of platformRoles) {
    const existing = await prisma.role.findFirst({ where: { organizationId: null, key: role.key } });
    const row = existing
      ? await prisma.role.update({ where: { id: existing.id }, data: { name: role.name } })
      : await prisma.role.create({ data: { key: role.key, name: role.name, isSystem: true } });
    const permissionRows = await prisma.permission.findMany({ where: { key: { in: role.grants } }, select: { id: true } });
    await prisma.rolePermission.deleteMany({ where: { roleId: row.id } });
    if (permissionRows.length) {
      await prisma.rolePermission.createMany({ data: permissionRows.map((permission) => ({ roleId: row.id, permissionId: permission.id })) });
    }
  }
  console.log(`✓ Permissions: ${permissions.length}, roles: ${roles.length + platformRoles.length}`);
}

async function upsertUser(input: {
  email: string;
  name: string;
  passwordHash: string;
  phone?: string;
  platformRole?: 'SUPER_ADMIN' | 'SUPPORT' | 'COMPLIANCE' | 'FINANCE' | null;
}) {
  return prisma.user.upsert({
    where: { email: input.email },
    update: { name: input.name, passwordHash: input.passwordHash, status: 'ACTIVE' },
    create: {
      email: input.email,
      name: input.name,
      phone: input.phone,
      passwordHash: input.passwordHash,
      status: 'ACTIVE',
      platformRole: input.platformRole ?? null,
      emailVerifiedAt: new Date(),
    },
  });
}

async function seedDemo() {
  const [adminHash, ownerHash, doctorHash, patientHash, receptionHash, accountantHash, pendingDoctorHash] =
    await Promise.all([
      bcrypt.hash(workspacePassword('admin'), 12),
      bcrypt.hash(workspacePassword('owner'), 12),
      bcrypt.hash(workspacePassword('doctor'), 12),
      bcrypt.hash(workspacePassword('patient'), 12),
      bcrypt.hash(workspacePassword('reception'), 12),
      bcrypt.hash(workspacePassword('finance'), 12),
      bcrypt.hash(workspacePassword('pending-doctor'), 12),
    ]);

  const admin = await upsertUser({
    email: 'admin@nabd.test',
    name: 'سالم الإداري',
    passwordHash: adminHash,
    platformRole: 'SUPER_ADMIN',
  });

  const organization = await prisma.organization.upsert({
    where: { slug: 'nabd-medical-center' },
    update: { status: 'APPROVED', isPublished: true, publishedAt: new Date('2026-08-14') },
    create: {
      slug: 'nabd-medical-center',
      name: 'مركز نبض الطبي',
      legalName: 'NABD Medical Center LLC',
      type: 'MEDICAL_CENTER',
      status: 'APPROVED',
      isPublished: true,
      publishedAt: new Date('2026-08-14'),
      countryCode: 'YE',
      city: 'صنعاء',
      timezone: 'Asia/Aden',
      currency: 'YER',
      email: 'owner@nabd.test',
      phone: '+967 1 234 567',
      description: 'رعاية متكاملة تجمع الطب العام والأسرة والقلب والأطفال في بيئة رقمية واحدة.',
      licenseNumber: 'MOH-9938',
      approvedAt: new Date('2026-08-14'),
      createdById: admin.id,
    },
  });

  await seedPermissionsAndRoles(organization.id);

  const owner = await upsertUser({
    email: 'owner@nabd.test',
    name: 'د. سارة العبسي',
    passwordHash: ownerHash,
    phone: '+967 777 100 200',
  });

  const doctorUser = await upsertUser({
    email: 'doctor@nabd.test',
    name: 'د. سارة العبسي',
    passwordHash: doctorHash,
    phone: '+967 777 100 201',
  });

  const patientUser = await upsertUser({
    email: 'patient@nabd.test',
    name: 'أمل محمد الحميري',
    passwordHash: patientHash,
    phone: '+967 777 300 400',
  });

  const receptionist = await upsertUser({
    email: 'reception@nabd.test',
    name: 'رنا الحكيمي',
    passwordHash: receptionHash,
  });

  const accountant = await upsertUser({
    email: 'finance@nabd.test',
    name: 'سامي القباطي',
    passwordHash: accountantHash,
  });

  const doctorProfile = await prisma.doctorProfile.upsert({
    where: { userId: doctorUser.id },
    update: { verificationStatus: 'VERIFIED' },
    create: {
      userId: doctorUser.id,
      licenseNumber: 'YE-MD-88421',
      licenseCountry: 'YE',
      licenseExpiry: new Date('2028-06-30'),
      verificationStatus: 'VERIFIED',
      yearsOfExperience: 12,
      bio: 'استشارية طب الأسرة، خبرة في إدارة الأمراض المزمنة والرعاية الوقائية.',
      specialties: ['طب الأسرة', 'الرعاية الوقائية'],
      qualifications: ['MD', 'بورد طب الأسرة'],
      languages: ['ar', 'en'],
    },
  });

  const patientProfile = await prisma.patientProfile.upsert({
    where: { userId: patientUser.id },
    update: {},
    create: {
      userId: patientUser.id,
      dateOfBirth: new Date('1991-04-18'),
      gender: 'FEMALE',
      countryCode: 'YE',
      city: 'صنعاء',
      bloodType: 'O+',
      emergencyName: 'محمد الحميري',
      emergencyPhone: '+967 777 300 401',
    },
  });

  const branch = await prisma.organizationBranch.upsert({
    where: { organizationId_code: { organizationId: organization.id, code: 'HDD' } },
    update: { isActive: true },
    create: {
      organizationId: organization.id,
      name: 'فرع حدة',
      code: 'HDD',
      address: 'شارع حدة، أمام مستشفى النور',
      city: 'صنعاء',
      countryCode: 'YE',
      phone: '+967 1 234 567',
      timezone: 'Asia/Aden',
      isPrimary: true,
      isActive: true,
    },
  });

  const department = await prisma.department.upsert({
    where: { organizationId_code: { organizationId: organization.id, code: 'FAM' } },
    update: { isActive: true },
    create: {
      organizationId: organization.id,
      branchId: branch.id,
      name: 'طب الأسرة',
      code: 'FAM',
      description: 'الاستشارات الوقائية ومتابعة الأمراض المزمنة.',
      isActive: true,
    },
  });

  const services = [
    { code: 'CONS-FAM', name: 'استشارة طب أسرة', durationMinutes: 30, price: 8000, type: 'CONSULTATION' },
    { code: 'FUP-CHR', name: 'متابعة أمراض مزمنة', durationMinutes: 20, price: 5000, type: 'FOLLOW_UP' },
    { code: 'CHK-COMP', name: 'فحص شامل', durationMinutes: 45, price: 15000, type: 'CHECKUP' },
    { code: 'TELE-FAM', name: 'استشارة عن بُعد', durationMinutes: 20, price: 6000, type: 'TELEMEDICINE' },
  ];
  const serviceRows = [];
  for (const service of services) {
    serviceRows.push(
      await prisma.organizationService.upsert({
        where: { organizationId_code: { organizationId: organization.id, code: service.code } },
        update: { name: service.name, price: service.price, isActive: true },
        create: {
          organizationId: organization.id,
          departmentId: department.id,
          code: service.code,
          name: service.name,
          type: service.type,
          durationMinutes: service.durationMinutes,
          price: service.price,
          currency: 'YER',
          isActive: true,
        },
      }),
    );
  }

  const roleRows = await prisma.role.findMany({
    where: { organizationId: organization.id, key: { in: ['ORG_OWNER', 'DOCTOR', 'RECEPTIONIST', 'ACCOUNTANT'] } },
  });
  const roleByKey = new Map(roleRows.map((role) => [role.key, role]));

  const memberships: Array<{ userId: string; roleKey: string; title: string }> = [
    { userId: owner.id, roleKey: 'ORG_OWNER', title: 'مالك المؤسسة' },
    { userId: doctorUser.id, roleKey: 'DOCTOR', title: 'استشارية طب الأسرة' },
    { userId: receptionist.id, roleKey: 'RECEPTIONIST', title: 'استقبال' },
    { userId: accountant.id, roleKey: 'ACCOUNTANT', title: 'محاسب' },
  ];
  for (const membership of memberships) {
    const row = await prisma.membership.upsert({
      where: { userId_organizationId: { userId: membership.userId, organizationId: organization.id } },
      update: { status: 'ACTIVE', title: membership.title },
      create: {
        userId: membership.userId,
        organizationId: organization.id,
        status: 'ACTIVE',
        title: membership.title,
        joinedAt: new Date(),
      },
    });
    const role = roleByKey.get(membership.roleKey);
    if (role) {
      await prisma.membershipRole.upsert({
        where: { membershipId_roleId: { membershipId: row.id, roleId: role.id } },
        update: {},
        create: { membershipId: row.id, roleId: role.id },
      });
    }
  }

  const existingAffiliation = await prisma.doctorOrganization.findFirst({
    where: { doctorProfileId: doctorProfile.id, organizationId: organization.id, branchId: branch.id },
  });
  const affiliation = existingAffiliation
    ? await prisma.doctorOrganization.update({
        where: { id: existingAffiliation.id },
        data: {
          status: 'ACTIVE',
          doctorConsentedAt: existingAffiliation.doctorConsentedAt ?? new Date(),
          organizationApprovedAt: existingAffiliation.organizationApprovedAt ?? new Date(),
        },
      })
    : await prisma.doctorOrganization.create({
        data: {
          doctorProfileId: doctorProfile.id,
          organizationId: organization.id,
          branchId: branch.id,
          status: 'ACTIVE',
          employmentType: 'FULL_TIME',
          consultationFee: 8000,
          doctorConsentedAt: new Date(),
          organizationApprovedAt: new Date(),
          respondedAt: new Date(),
        },
      });

  for (const service of serviceRows) {
    await prisma.doctorOrganizationService.upsert({
      where: {
        doctorOrganizationId_serviceId: {
          doctorOrganizationId: affiliation.id,
          serviceId: service.id,
        },
      },
      update: { isActive: true },
      create: {
        doctorOrganizationId: affiliation.id,
        serviceId: service.id,
        isActive: true,
      },
    });
  }

  for (const day of [0, 1, 2, 3, 4, 6]) {
    const existing = await prisma.doctorAvailability.findFirst({
      where: { doctorProfileId: doctorProfile.id, organizationId: organization.id, dayOfWeek: day, startTime: '09:00' },
    });
    if (!existing) {
      await prisma.doctorAvailability.create({
        data: {
          doctorProfileId: doctorProfile.id,
          organizationId: organization.id,
          branchId: branch.id,
          dayOfWeek: day,
          startTime: '09:00',
          endTime: '17:00',
          slotDurationMinutes: 30,
          appointmentType: 'IN_PERSON',
          isActive: true,
          isApproved: true,
          approvedAt: new Date(),
        },
      });
    } else if (!existing.isApproved) {
      await prisma.doctorAvailability.update({
        where: { id: existing.id },
        data: { isApproved: true, approvedAt: new Date() },
      });
    }
  }

  const organizationPatient = await prisma.organizationPatient.upsert({
    where: { organizationId_patientProfileId: { organizationId: organization.id, patientProfileId: patientProfile.id } },
    update: { status: 'ACTIVE' },
    create: {
      organizationId: organization.id,
      patientProfileId: patientProfile.id,
      fileNumber: 'NBD-0001',
      status: 'ACTIVE',
      firstVisitAt: new Date('2026-06-12'),
      lastVisitAt: new Date('2026-11-02'),
    },
  });

  const now = new Date();
  const at = (dayOffset: number, hour: number, minute: number) => {
    const date = new Date(now);
    date.setDate(date.getDate() + dayOffset);
    date.setHours(hour, minute, 0, 0);
    return date;
  };

  const appointmentSeeds = [
    { reference: 'NBD-APT-1001', offset: 0, hour: 9, minute: 0, status: 'COMPLETED' as const, serviceIndex: 0 },
    { reference: 'NBD-APT-1002', offset: 0, hour: 10, minute: 30, status: 'PENDING' as const, serviceIndex: 1 },
    { reference: 'NBD-APT-1003', offset: 1, hour: 11, minute: 0, status: 'CONFIRMED' as const, serviceIndex: 2 },
    { reference: 'NBD-APT-1004', offset: 2, hour: 9, minute: 30, status: 'CONFIRMED' as const, serviceIndex: 0 },
  ];

  for (const appointment of appointmentSeeds) {
    const startAt = at(appointment.offset, appointment.hour, appointment.minute);
    const service = serviceRows[appointment.serviceIndex];
    const endAt = new Date(startAt.getTime() + service.durationMinutes * 60_000);
    await prisma.appointment.upsert({
      where: { reference: appointment.reference },
      update: { status: appointment.status },
      create: {
        reference: appointment.reference,
        organizationId: organization.id,
        branchId: branch.id,
        departmentId: department.id,
        doctorProfileId: doctorProfile.id,
        organizationPatientId: organizationPatient.id,
        serviceId: service.id,
        type: 'IN_PERSON',
        status: appointment.status,
        startAt,
        endAt,
        reason: 'متابعة دورية',
        createdById: receptionist.id,
      },
    });
  }

  const invoice = await prisma.invoice.upsert({
    where: { organizationId_number: { organizationId: organization.id, number: 'NBD-INV-1001' } },
    update: {},
    create: {
      organizationId: organization.id,
      organizationPatientId: organizationPatient.id,
      number: 'NBD-INV-1001',
      status: 'PAID',
      currency: 'YER',
      subtotal: 8000,
      tax: 0,
      total: 8000,
      issuedAt: now,
      paidAt: now,
      createdById: accountant.id,
    },
  });

  const existingItem = await prisma.invoiceItem.findFirst({ where: { invoiceId: invoice.id } });
  if (!existingItem) {
    await prisma.invoiceItem.create({
      data: { invoiceId: invoice.id, description: 'استشارة طب أسرة', quantity: 1, unitPrice: 8000, total: 8000 },
    });
  }
  const existingPayment = await prisma.payment.findFirst({ where: { invoiceId: invoice.id } });
  if (!existingPayment) {
    await prisma.payment.create({
      data: {
        organizationId: organization.id,
        invoiceId: invoice.id,
        amount: 8000,
        currency: 'YER',
        method: 'CASH',
        status: 'SUCCEEDED',
        provider: 'manual',
        paidAt: now,
        createdById: accountant.id,
      },
    });
  }

  await prisma.subscription.upsert({
    where: { id: 'seed-subscription-professional' },
    update: { status: 'ACTIVE' },
    create: {
      id: 'seed-subscription-professional',
      organizationId: organization.id,
      planId: (await prisma.plan.findUniqueOrThrow({ where: { key: 'professional' } })).id,
      status: 'ACTIVE',
      currentPeriodStart: new Date('2026-12-01'),
      currentPeriodEnd: new Date('2027-01-01'),
    },
  });

  // ── Additional practice locations for the same doctor ────────────────────
  // A doctor can work at a medical centre, a hospital, and a private clinic.
  // Each location has its own branches, services, and availability windows.
  const raha = await prisma.organization.upsert({
    where: { slug: 'raha-hospital' },
    update: { status: 'APPROVED', isPublished: true, publishedAt: new Date('2026-07-02') },
    create: {
      slug: 'raha-hospital',
      name: 'مستشفى الرحمة',
      legalName: 'Raha Hospital LLC',
      type: 'HOSPITAL',
      status: 'APPROVED',
      isPublished: true,
      publishedAt: new Date('2026-07-02'),
      countryCode: 'YE',
      city: 'صنعاء',
      timezone: 'Asia/Aden',
      currency: 'YER',
      email: 'info@raha.demo',
      phone: '+967 1 555 100',
      description: 'مستشفى عام يقدم الرعاية التخصصية والطوارئ والعيادات الخارجية.',
      licenseNumber: 'MOH-7712',
      approvedAt: new Date('2026-07-02'),
      createdById: admin.id,
    },
  });

  const rahaBranch = await prisma.organizationBranch.upsert({
    where: { organizationId_code: { organizationId: raha.id, code: 'MAIN' } },
    update: { isActive: true },
    create: {
      organizationId: raha.id,
      name: 'المبنى الرئيسي',
      code: 'MAIN',
      address: 'شارع الزبيري، أمام البنك المركزي',
      city: 'صنعاء',
      countryCode: 'YE',
      phone: '+967 1 555 100',
      timezone: 'Asia/Aden',
      isPrimary: true,
      isActive: true,
    },
  });

  const rahaDepartment = await prisma.department.upsert({
    where: { organizationId_code: { organizationId: raha.id, code: 'AMB' } },
    update: { isActive: true },
    create: {
      organizationId: raha.id,
      branchId: rahaBranch.id,
      name: 'العيادات الخارجية',
      code: 'AMB',
      description: 'استشارات متخصصة في المساء.',
      isActive: true,
    },
  });

  const rahaServices = [];
  for (const service of [
    { code: 'RHA-FAM', name: 'استشارة طب الأسرة', durationMinutes: 30, price: 10000, type: 'CONSULTATION' },
    { code: 'RHA-FUP', name: 'متابعة مزمنة', durationMinutes: 20, price: 7000, type: 'FOLLOW_UP' },
  ]) {
    rahaServices.push(
      await prisma.organizationService.upsert({
        where: { organizationId_code: { organizationId: raha.id, code: service.code } },
        update: { name: service.name, price: service.price, isActive: true },
        create: {
          organizationId: raha.id,
          departmentId: rahaDepartment.id,
          code: service.code,
          name: service.name,
          type: service.type,
          durationMinutes: service.durationMinutes,
          price: service.price,
          currency: 'YER',
          isActive: true,
        },
      }),
    );
  }

  const clinic = await prisma.organization.upsert({
    where: { slug: 'alabsi-family-clinic' },
    update: { status: 'APPROVED', isPublished: true, publishedAt: new Date('2026-09-01') },
    create: {
      slug: 'alabsi-family-clinic',
      name: 'عيادة العبسي لطب الأسرة',
      type: 'CLINIC',
      status: 'APPROVED',
      isPublished: true,
      publishedAt: new Date('2026-09-01'),
      countryCode: 'YE',
      city: 'صنعاء',
      timezone: 'Asia/Aden',
      currency: 'YER',
      email: 'clinic@nabd.test',
      phone: '+967 777 100 201',
      description: 'عيادة خاصة للدكتورة سارة العبسي، استشارات طب الأسرة والرعاية الوقائية.',
      licenseNumber: 'MOH-5521',
      approvedAt: new Date('2026-09-01'),
      createdById: doctorUser.id,
    },
  });

  const clinicBranch = await prisma.organizationBranch.upsert({
    where: { organizationId_code: { organizationId: clinic.id, code: 'CLN' } },
    update: { isActive: true },
    create: {
      organizationId: clinic.id,
      name: 'عيادة العبسي',
      code: 'CLN',
      address: 'شارع 45، حي الأصبحي',
      city: 'صنعاء',
      countryCode: 'YE',
      phone: '+967 777 100 201',
      timezone: 'Asia/Aden',
      isPrimary: true,
      isActive: true,
    },
  });

  const clinicDepartment = await prisma.department.upsert({
    where: { organizationId_code: { organizationId: clinic.id, code: 'FAM' } },
    update: { isActive: true },
    create: {
      organizationId: clinic.id,
      branchId: clinicBranch.id,
      name: 'طب الأسرة',
      code: 'FAM',
      description: 'استشارات خاصة بموعد مسبق.',
      isActive: true,
    },
  });

  const clinicServices = [];
  for (const service of [
    { code: 'CLN-CONS', name: 'استشارة خاصة', durationMinutes: 30, price: 7000, type: 'CONSULTATION' },
    { code: 'CLN-CHK', name: 'فحص وقائي', durationMinutes: 40, price: 12000, type: 'CHECKUP' },
  ]) {
    clinicServices.push(
      await prisma.organizationService.upsert({
        where: { organizationId_code: { organizationId: clinic.id, code: service.code } },
        update: { name: service.name, price: service.price, isActive: true },
        create: {
          organizationId: clinic.id,
          departmentId: clinicDepartment.id,
          code: service.code,
          name: service.name,
          type: service.type,
          durationMinutes: service.durationMinutes,
          price: service.price,
          currency: 'YER',
          isActive: true,
        },
      }),
    );
  }

  const practices = [
    { organization: organization, branch: branch, fee: 8000, employmentType: 'FULL_TIME', services: serviceRows },
    { organization: raha, branch: rahaBranch, fee: 10000, employmentType: 'PART_TIME', services: rahaServices },
    { organization: clinic, branch: clinicBranch, fee: 7000, employmentType: 'OWNER', services: clinicServices },
  ];
  for (const practice of practices) {
    const existingLink = await prisma.doctorOrganization.findFirst({
      where: {
        doctorProfileId: doctorProfile.id,
        organizationId: practice.organization.id,
        branchId: practice.branch.id,
      },
    });
    const link = existingLink
      ? await prisma.doctorOrganization.update({
          where: { id: existingLink.id },
          data: {
            status: 'ACTIVE',
            doctorConsentedAt: existingLink.doctorConsentedAt ?? new Date(),
            organizationApprovedAt: existingLink.organizationApprovedAt ?? new Date(),
          },
        })
      : await prisma.doctorOrganization.create({
          data: {
            doctorProfileId: doctorProfile.id,
            organizationId: practice.organization.id,
            branchId: practice.branch.id,
            status: 'ACTIVE',
            employmentType: practice.employmentType,
            consultationFee: practice.fee,
            doctorConsentedAt: new Date(),
            organizationApprovedAt: new Date(),
            respondedAt: new Date(),
          },
        });
    for (const service of practice.services) {
      await prisma.doctorOrganizationService.upsert({
        where: {
          doctorOrganizationId_serviceId: {
            doctorOrganizationId: link.id,
            serviceId: service.id,
          },
        },
        update: { isActive: true },
        create: { doctorOrganizationId: link.id, serviceId: service.id, isActive: true },
      });
    }
  }

  const availabilitySeeds = [
    { org: raha, branch: rahaBranch, days: [0, 2, 4], start: '16:00', end: '21:00' },
    { org: clinic, branch: clinicBranch, days: [1, 3], start: '10:00', end: '14:00' },
  ];
  for (const window of availabilitySeeds) {
    for (const day of window.days) {
      const existing = await prisma.doctorAvailability.findFirst({
        where: {
          doctorProfileId: doctorProfile.id,
          organizationId: window.org.id,
          dayOfWeek: day,
          startTime: window.start,
        },
      });
      if (!existing) {
        await prisma.doctorAvailability.create({
          data: {
            doctorProfileId: doctorProfile.id,
            organizationId: window.org.id,
            branchId: window.branch.id,
            dayOfWeek: day,
            startTime: window.start,
            endTime: window.end,
            slotDurationMinutes: 30,
            appointmentType: 'IN_PERSON',
            isActive: true,
            isApproved: true,
            approvedAt: new Date(),
          },
        });
      } else if (!existing.isApproved) {
        await prisma.doctorAvailability.update({
          where: { id: existing.id },
          data: { isApproved: true, approvedAt: new Date() },
        });
      }
    }
  }

  const rahaPatient = await prisma.organizationPatient.upsert({
    where: { organizationId_patientProfileId: { organizationId: raha.id, patientProfileId: patientProfile.id } },
    update: { status: 'ACTIVE' },
    create: {
      organizationId: raha.id,
      patientProfileId: patientProfile.id,
      fileNumber: 'RHA-0001',
      status: 'ACTIVE',
      firstVisitAt: new Date('2026-10-04'),
    },
  });

  const rahaAppointmentStart = at(1, 17, 0);
  await prisma.appointment.upsert({
    where: { reference: 'NBD-APT-2001' },
    update: { status: 'CONFIRMED', startAt: rahaAppointmentStart, endAt: new Date(rahaAppointmentStart.getTime() + rahaServices[0].durationMinutes * 60_000) },
    create: {
      reference: 'NBD-APT-2001',
      organizationId: raha.id,
      branchId: rahaBranch.id,
      departmentId: rahaDepartment.id,
      doctorProfileId: doctorProfile.id,
      organizationPatientId: rahaPatient.id,
      serviceId: rahaServices[0].id,
      type: 'IN_PERSON',
      status: 'CONFIRMED',
      startAt: rahaAppointmentStart,
      endAt: new Date(rahaAppointmentStart.getTime() + rahaServices[0].durationMinutes * 60_000),
      reason: 'متابعة ضغط الدم',
      createdById: receptionist.id,
    },
  });

  const clinicAppointmentStart = at(2, 11, 0);
  await prisma.appointment.upsert({
    where: { reference: 'NBD-APT-3001' },
    update: { status: 'PENDING', startAt: clinicAppointmentStart, endAt: new Date(clinicAppointmentStart.getTime() + clinicServices[0].durationMinutes * 60_000) },
    create: {
      reference: 'NBD-APT-3001',
      organizationId: clinic.id,
      branchId: clinicBranch.id,
      departmentId: clinicDepartment.id,
      doctorProfileId: doctorProfile.id,
      organizationPatientId: (await prisma.organizationPatient.upsert({
        where: { organizationId_patientProfileId: { organizationId: clinic.id, patientProfileId: patientProfile.id } },
        update: {},
        create: {
          organizationId: clinic.id,
          patientProfileId: patientProfile.id,
          fileNumber: 'CLN-0001',
          status: 'ACTIVE',
        },
      })).id,
      serviceId: clinicServices[0].id,
      type: 'IN_PERSON',
      status: 'PENDING',
      startAt: clinicAppointmentStart,
      endAt: new Date(clinicAppointmentStart.getTime() + clinicServices[0].durationMinutes * 60_000),
      reason: 'استشارة خاصة',
      createdById: doctorUser.id,
    },
  });

  // ── Messaging, notifications, verification queue, support, audit ─────────
  const conversation = await prisma.conversation.upsert({
    where: { id: 'seed-conversation-1' },
    update: { updatedAt: new Date() },
    create: {
      id: 'seed-conversation-1',
      organizationId: organization.id,
      organizationPatientId: organizationPatient.id,
      subject: 'متابعة نتائج الفحص',
      channelType: 'PATIENT_CLINIC',
    },
  });
  for (const participant of [
    { userId: patientUser.id, role: 'PATIENT' },
    { userId: doctorUser.id, role: 'DOCTOR' },
  ]) {
    await prisma.conversationParticipant.upsert({
      where: { conversationId_userId: { conversationId: conversation.id, userId: participant.userId } },
      update: { role: participant.role },
      create: { conversationId: conversation.id, userId: participant.userId, role: participant.role },
    });
  }
  await prisma.message.upsert({
    where: { id: 'seed-message-1' },
    update: {},
    create: {
      id: 'seed-message-1',
      conversationId: conversation.id,
      senderId: doctorUser.id,
      body: 'أهلًا أمل، نتائج التحليل ضمن المعدل الطبيعي. هل لديك أي أعراض جديدة؟',
      readAt: new Date(),
      createdAt: new Date(Date.now() - 2 * 60 * 60_000),
    },
  });
  await prisma.message.upsert({
    where: { id: 'seed-message-2' },
    update: {},
    create: {
      id: 'seed-message-2',
      conversationId: conversation.id,
      senderId: patientUser.id,
      body: 'شكرًا دكتورة. لا توجد أعراض جديدة، فقط بعض التعب في المساء.',
      createdAt: new Date(Date.now() - 90 * 60_000),
    },
  });

  await prisma.notification.upsert({
    where: { id: 'seed-notification-1' },
    update: {},
    create: {
      id: 'seed-notification-1',
      userId: patientUser.id,
      organizationId: organization.id,
      type: 'APPOINTMENT_REMINDER',
      title: 'تذكير بموعدك',
      body: 'لديك موعد قادم في مركز نبض الطبي. يرجى الحضور قبل الموعد بعشر دقائق.',
      data: { href: '/patient/appointments' },
    },
  });
  await prisma.notification.upsert({
    where: { id: 'seed-notification-2' },
    update: {},
    create: {
      id: 'seed-notification-2',
      userId: doctorUser.id,
      organizationId: organization.id,
      type: 'MESSAGE',
      title: 'رسالة جديدة من المريضة',
      body: 'وصلتك رسالة جديدة من أمل محمد الحميري.',
      data: { href: '/doctor/messages' },
    },
  });

  const pendingOrganization = await prisma.organization.upsert({
    where: { slug: 'salam-specialist' },
    update: { status: 'UNDER_REVIEW' },
    create: {
      slug: 'salam-specialist',
      name: 'عيادة السلام التخصصية',
      type: 'CLINIC',
      status: 'UNDER_REVIEW',
      countryCode: 'YE',
      city: 'عدن',
      timezone: 'Asia/Aden',
      currency: 'YER',
      email: 'hello@salam.demo',
      phone: '+967 2 333 444',
      description: 'عيادة تخصصية في عدن تقدم خدمات القلب والأوعية الدموية.',
      licenseNumber: 'MOH-8102',
      createdById: owner.id,
    },
  });
  await prisma.organizationBranch.upsert({
    where: { organizationId_code: { organizationId: pendingOrganization.id, code: 'MAIN' } },
    update: { isActive: true },
    create: {
      organizationId: pendingOrganization.id,
      name: 'الفرع الرئيسي',
      code: 'MAIN',
      city: 'عدن',
      address: 'المنصورة، شارع المدينة',
      countryCode: 'YE',
      isPrimary: true,
      isActive: true,
    },
  });
  await prisma.verificationDocument.upsert({
    where: { id: 'seed-verification-org-1' },
    update: {},
    create: {
      id: 'seed-verification-org-1',
      organizationId: pendingOrganization.id,
      type: 'COMMERCIAL_REGISTRATION',
      status: 'PENDING',
      notes: 'السجل التجاري والرخصة الصحية (بيانات تجريبية).',
    },
  });

  const pendingDoctorUser = await upsertUser({
    email: 'pending.doctor@nabd.test',
    name: 'د. ليلى الشامي',
    passwordHash: pendingDoctorHash,
    phone: '+967 777 500 600',
  });
  const pendingDoctor = await prisma.doctorProfile.upsert({
    where: { userId: pendingDoctorUser.id },
    update: { verificationStatus: 'SUBMITTED' },
    create: {
      userId: pendingDoctorUser.id,
      licenseNumber: 'YE-MD-99117',
      licenseCountry: 'YE',
      licenseExpiry: new Date('2029-03-31'),
      verificationStatus: 'SUBMITTED',
      yearsOfExperience: 8,
      bio: 'استشارية قلب وأوعية دموية، خبرة في عيادات القلب التخصصية.',
      specialties: ['أمراض القلب', 'الرعاية الوقائية'],
      qualifications: ['MD', 'بورد أمراض القلب'],
      languages: ['ar', 'en'],
    },
  });
  await prisma.verificationDocument.upsert({
    where: { id: 'seed-verification-doctor-1' },
    update: {},
    create: {
      id: 'seed-verification-doctor-1',
      doctorProfileId: pendingDoctor.id,
      type: 'MEDICAL_LICENSE',
      status: 'PENDING',
      notes: 'صورة الترخيص الطبي (بيانات تجريبية).',
    },
  });

  await prisma.supportTicket.upsert({
    where: { id: 'seed-support-1' },
    update: { status: 'OPEN' },
    create: {
      id: 'seed-support-1',
      organizationId: organization.id,
      requesterId: owner.id,
      subject: 'طلب تفعيل فرع إضافي',
      description: 'نرغب في إضافة فرع جديد في شارع تعز وربطه بجدول الطبيبة.',
      status: 'OPEN',
      priority: 'NORMAL',
    },
  });

  await prisma.adCampaign.upsert({
    where: { id: 'seed-ad-1' },
    update: { status: 'ACTIVE' },
    create: {
      id: 'seed-ad-1',
      organizationId: organization.id,
      name: 'حملة الفحص الشامل',
      status: 'ACTIVE',
      budget: 150000,
      spent: 42000,
      startsAt: new Date('2026-11-01'),
      endsAt: new Date('2027-01-31'),
      targeting: { city: 'صنعاء', specialty: 'طب الأسرة' },
    },
  });
  await prisma.adCreative.upsert({
    where: { id: 'seed-ad-creative-1' },
    update: {},
    create: {
      id: 'seed-ad-creative-1',
      campaignId: 'seed-ad-1',
      title: 'فحص شامل بسعر خاص',
      body: 'احجز فحصك الشامل في مركز نبض الطبي.',
      ctaUrl: '/doctors',
    },
  });

  const auditSeeds = [
    {
      id: 'seed-audit-1',
      organizationId: null,
      actorUserId: admin.id,
      action: 'organization.approved',
      entity: 'Organization',
      entityId: organization.id,
      metadata: { slug: organization.slug },
      createdAt: new Date('2026-08-14T09:15:00Z'),
    },
    {
      id: 'seed-audit-2',
      organizationId: organization.id,
      actorUserId: receptionist.id,
      action: 'appointment.created',
      entity: 'Appointment',
      entityId: null,
      metadata: { reference: 'NBD-APT-1002' },
      createdAt: new Date('2026-12-11T08:30:00Z'),
    },
    {
      id: 'seed-audit-3',
      organizationId: organization.id,
      actorUserId: accountant.id,
      action: 'invoice.recorded',
      entity: 'Invoice',
      entityId: null,
      metadata: { number: 'NBD-INV-1001', provider: 'manual' },
      createdAt: new Date('2026-12-11T12:05:00Z'),
    },
  ];
  for (const event of auditSeeds) {
    await prisma.auditLog.upsert({ where: { id: event.id }, update: {}, create: event });
  }

  console.log('✓ Demo organization, staff, services, appointments, and invoice');
  console.log('  Workspace accounts now use @nabd.test addresses with unique passwords.');
  console.log('  Run `npm run db:provision` to print the current credentials.');
}

async function main() {
  console.log('Seeding NABD database…');
  await seedPlans();
  await seedPlatformSettings();
  if (SEED_DEMO) {
    await seedDemo();
  } else {
    console.log('• Demo data skipped (NABD_SEED_DEMO=false)');
  }
  console.log('Seed complete.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
