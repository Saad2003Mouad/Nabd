import { createHmac } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

/**
 * Provisions the named NABD workspace test accounts.
 *
 * The platform demo/seed previously shipped four shared @nabd.demo logins.
 * This script migrates those users in place (so their appointments, charts,
 * and memberships survive) to named @nabd.test accounts with unique
 * passwords derived from NABD_WORKSPACE_PASSWORD_SEED.
 *
 * These are still fictional test accounts backed by real database rows.
 * Never reuse these credentials or this domain for real patient data.
 */

const prisma = new PrismaClient();
const seed = process.env.NABD_WORKSPACE_PASSWORD_SEED?.trim();

if (!seed || seed.length < 24) {
  throw new Error(
    'NABD_WORKSPACE_PASSWORD_SEED must be set to at least 24 characters in .env.local',
  );
}

type AccountKind = 'platform' | 'patient' | 'doctor' | 'pending-doctor' | 'staff';

type AccountSpec = {
  key: string;
  email: string;
  oldEmails: string[];
  name: string;
  kind: AccountKind;
  platformRole?: 'SUPER_ADMIN' | 'SUPPORT' | 'COMPLIANCE' | 'FINANCE';
  orgRole?: string;
  title?: string;
};

const ACCOUNTS: AccountSpec[] = [
  {
    key: 'admin',
    email: 'admin@nabd.test',
    oldEmails: ['admin@nabd.demo'],
    name: 'سالم الإداري',
    kind: 'platform',
    platformRole: 'SUPER_ADMIN',
  },
  {
    key: 'compliance',
    email: 'compliance@nabd.test',
    oldEmails: [],
    name: 'هدى المراجعة',
    kind: 'platform',
    platformRole: 'COMPLIANCE',
  },
  {
    key: 'support',
    email: 'support@nabd.test',
    oldEmails: [],
    name: 'ياسر الدعم',
    kind: 'platform',
    platformRole: 'SUPPORT',
  },
  {
    key: 'owner',
    email: 'owner@nabd.test',
    oldEmails: ['owner@nabd.demo'],
    name: 'د. سارة العبسي',
    kind: 'staff',
    orgRole: 'ORG_OWNER',
    title: 'مالك المؤسسة',
  },
  {
    key: 'manager',
    email: 'manager@nabd.test',
    oldEmails: [],
    name: 'أ. محمد الأهدل',
    kind: 'staff',
    orgRole: 'ORG_ADMIN',
    title: 'مدير العمليات',
  },
  {
    key: 'doctor',
    email: 'doctor@nabd.test',
    oldEmails: ['sara@nabd.demo'],
    name: 'د. سارة العبسي',
    kind: 'doctor',
    orgRole: 'DOCTOR',
    title: 'استشارية طب الأسرة',
  },
  {
    key: 'nurse',
    email: 'nurse@nabd.test',
    oldEmails: [],
    name: 'أ. نجلاء السقاف',
    kind: 'staff',
    orgRole: 'NURSE',
    title: 'ممرضة',
  },
  {
    key: 'reception',
    email: 'reception@nabd.test',
    oldEmails: ['rana@nabd.demo'],
    name: 'رنا الحكيمي',
    kind: 'staff',
    orgRole: 'RECEPTIONIST',
    title: 'استقبال',
  },
  {
    key: 'finance',
    email: 'finance@nabd.test',
    oldEmails: ['sami@nabd.demo'],
    name: 'سامي القباطي',
    kind: 'staff',
    orgRole: 'ACCOUNTANT',
    title: 'محاسب',
  },
  {
    key: 'patient',
    email: 'patient@nabd.test',
    oldEmails: ['amal@nabd.demo'],
    name: 'أمل محمد الحميري',
    kind: 'patient',
  },
  {
    key: 'pending-doctor',
    email: 'pending.doctor@nabd.test',
    oldEmails: ['layla@nabd.demo'],
    name: 'د. ليلى الشامي',
    kind: 'pending-doctor',
  },
];

function passwordFor(key: string) {
  // base64url keeps the credential easy to copy without shell escaping.
  const body = createHmac('sha256', seed).update(`nabd-workspace:${key}:v1`).digest('base64url').slice(0, 15);
  return `Nabd!${body}7`;
}

async function main() {
  const organization = await prisma.organization.findFirst({
    where: { slug: 'nabd-medical-center' },
    select: { id: true, name: true },
  });
  if (!organization) throw new Error('NABD Medical Center organization is missing. Run the seed first.');

  const roles = await prisma.role.findMany({
    where: { organizationId: organization.id },
    select: { id: true, key: true },
  });
  const roleByKey = new Map(roles.map((role) => [role.key, role]));

  const report: Array<{ email: string; password: string; role: string; name: string }> = [];

  for (const account of ACCOUNTS) {
    const matches = await prisma.user.findMany({
      where: { email: { in: [account.email, ...account.oldEmails] } },
      select: { id: true, email: true },
    });

    if (matches.length > 1) {
      throw new Error(
        `Both ${account.email} and an old address exist. Resolve the duplicate user before provisioning.`,
      );
    }

    const password = passwordFor(account.key);
    const passwordHash = await bcrypt.hash(password, 12);
    const existing = matches[0];

    const user = existing
      ? await prisma.user.update({
          where: { id: existing.id },
          data: {
            email: account.email,
            name: account.name,
            passwordHash,
            status: 'ACTIVE',
            platformRole: account.platformRole ?? null,
            emailVerifiedAt: new Date(),
          },
        })
      : await prisma.user.create({
          data: {
            email: account.email,
            name: account.name,
            passwordHash,
            status: 'ACTIVE',
            platformRole: account.platformRole ?? null,
            emailVerifiedAt: new Date(),
            locale: 'ar',
            timezone: 'Asia/Aden',
          },
        });

    if (account.kind === 'patient') {
      await prisma.patientProfile.upsert({
        where: { userId: user.id },
        update: {},
        create: {
          userId: user.id,
          dateOfBirth: new Date('1991-04-18'),
          gender: 'FEMALE',
          countryCode: 'YE',
          city: 'صنعاء',
          bloodType: 'O+',
          emergencyName: 'محمد الحميري',
          emergencyPhone: '+967 777 300 401',
        },
      });
    }

    if (account.kind === 'doctor') {
      const profile = await prisma.doctorProfile.upsert({
        where: { userId: user.id },
        update: { verificationStatus: 'VERIFIED' },
        create: {
          userId: user.id,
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
      await prisma.doctorOrganization.upsert({
        where: { doctorProfileId_organizationId: { doctorProfileId: profile.id, organizationId: organization.id } },
        update: { status: 'ACTIVE' },
        create: {
          doctorProfileId: profile.id,
          organizationId: organization.id,
          status: 'ACTIVE',
          employmentType: 'FULL_TIME',
        },
      });
    }

    if (account.kind === 'pending-doctor') {
      const profile = await prisma.doctorProfile.upsert({
        where: { userId: user.id },
        update: { verificationStatus: 'SUBMITTED' },
        create: {
          userId: user.id,
          licenseNumber: 'YE-MD-77104',
          licenseCountry: 'YE',
          licenseExpiry: new Date('2027-09-30'),
          verificationStatus: 'SUBMITTED',
          yearsOfExperience: 8,
          bio: 'طبيبة أطفال، طلب اعتماد قيد المراجعة.',
          specialties: ['طب الأطفال'],
          qualifications: ['MD'],
          languages: ['ar', 'en'],
        },
      });
      const document = await prisma.verificationDocument.findFirst({
        where: { doctorProfileId: profile.id, type: 'MEDICAL_LICENSE' },
        select: { id: true },
      });
      if (!document) {
        await prisma.verificationDocument.create({
          data: {
            doctorProfileId: profile.id,
            type: 'MEDICAL_LICENSE',
            status: 'PENDING',
            notes: 'ترخيص مرفوع بانتظار مراجعة الامتثال.',
          },
        });
      }
    }

    if (account.orgRole) {
      const role = roleByKey.get(account.orgRole);
      if (!role) throw new Error(`Role ${account.orgRole} is missing from the organization`);
      const membership = await prisma.membership.upsert({
        where: { userId_organizationId: { userId: user.id, organizationId: organization.id } },
        update: { status: 'ACTIVE', title: account.title },
        create: {
          userId: user.id,
          organizationId: organization.id,
          status: 'ACTIVE',
          title: account.title,
          joinedAt: new Date(),
        },
      });
      await prisma.membershipRole.upsert({
        where: { membershipId_roleId: { membershipId: membership.id, roleId: role.id } },
        update: {},
        create: { membershipId: membership.id, roleId: role.id },
      });
    }

    report.push({
      email: account.email,
      password,
      role: account.platformRole ?? account.orgRole ?? (account.kind === 'patient' ? 'PATIENT' : 'DOCTOR'),
      name: account.name,
    });
  }

  // Force every old shared session to re-authenticate with the new accounts.
  const userIds = await prisma.user.findMany({
    where: { email: { in: ACCOUNTS.map((account) => account.email) } },
    select: { id: true },
  });
  await prisma.userSession.updateMany({
    where: { userId: { in: userIds.map((user) => user.id) }, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  console.log(`\nWorkspace accounts provisioned for ${organization.name}:\n`);
  for (const row of report) {
    console.log(`${row.email.padEnd(30)} ${row.password.padEnd(24)} ${row.role.padEnd(14)} ${row.name}`);
  }
  console.log('\nThese are fictional test accounts on a demo database. Do not use them for real patient data.\n');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
