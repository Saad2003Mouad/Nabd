import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEMO_PASSWORD = process.env.NABD_SEED_DEMO_PASSWORD || 'NabdDemo!2026';
const SEED_DEMO = process.env.NABD_SEED_DEMO !== 'false';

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
      grants: ['org:read', 'org:write', 'patients:read', 'patients:write', 'appointments:read', 'appointments:write', 'queue:read', 'queue:write', 'clinical:read', 'finance:read', 'staff:read', 'staff:write', 'settings:read', 'settings:write', 'reports:read', 'audit:read', 'ads:read', 'ads:write'],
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
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  const admin = await upsertUser({
    email: 'admin@nabd.demo',
    name: 'سالم الإداري',
    passwordHash,
    platformRole: 'SUPER_ADMIN',
  });

  const organization = await prisma.organization.upsert({
    where: { slug: 'nabd-medical-center' },
    update: { status: 'APPROVED' },
    create: {
      slug: 'nabd-medical-center',
      name: 'مركز نبض الطبي',
      legalName: 'NABD Medical Center LLC',
      type: 'MEDICAL_CENTER',
      status: 'APPROVED',
      countryCode: 'YE',
      city: 'صنعاء',
      timezone: 'Asia/Aden',
      currency: 'YER',
      email: 'owner@nabd.demo',
      phone: '+967 1 234 567',
      description: 'رعاية متكاملة تجمع الطب العام والأسرة والقلب والأطفال في بيئة رقمية واحدة.',
      licenseNumber: 'MOH-9938',
      approvedAt: new Date('2026-08-14'),
      createdById: admin.id,
    },
  });

  await seedPermissionsAndRoles(organization.id);

  const owner = await upsertUser({
    email: 'owner@nabd.demo',
    name: 'د. سارة العبسي',
    passwordHash,
    phone: '+967 777 100 200',
  });

  const doctorUser = await upsertUser({
    email: 'sara@nabd.demo',
    name: 'د. سارة العبسي',
    passwordHash,
    phone: '+967 777 100 201',
  });

  const patientUser = await upsertUser({
    email: 'amal@nabd.demo',
    name: 'أمل محمد الحميري',
    passwordHash,
    phone: '+967 777 300 400',
  });

  const receptionist = await upsertUser({
    email: 'rana@nabd.demo',
    name: 'رنا الحكيمي',
    passwordHash,
  });

  const accountant = await upsertUser({
    email: 'sami@nabd.demo',
    name: 'سامي القباطي',
    passwordHash,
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

  await prisma.doctorOrganization.upsert({
    where: { doctorProfileId_organizationId: { doctorProfileId: doctorProfile.id, organizationId: organization.id } },
    update: { status: 'ACTIVE', branchId: branch.id },
    create: {
      doctorProfileId: doctorProfile.id,
      organizationId: organization.id,
      branchId: branch.id,
      status: 'ACTIVE',
      employmentType: 'FULL_TIME',
      consultationFee: 8000,
    },
  });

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
        },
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

  console.log('✓ Demo organization, staff, services, appointments, and invoice');
  console.log(`  Admin:   admin@nabd.demo`);
  console.log(`  Owner:   owner@nabd.demo`);
  console.log(`  Doctor:  sara@nabd.demo`);
  console.log(`  Patient: amal@nabd.demo`);
  console.log(`  Password: ${DEMO_PASSWORD}`);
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
