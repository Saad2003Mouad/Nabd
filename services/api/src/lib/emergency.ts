import { prisma } from '@nabd/db';
import type { AuthenticatedUser } from '@nabd/auth';

/** Break-glass grants are intentionally short-lived. */
export const EMERGENCY_ACCESS_MINUTES = 30;

export const EMERGENCY_SCOPE = [
  'identity',
  'allergies',
  'conditions',
  'medications',
  'recent_flagged_labs',
] as const;

/**
 * Reads the minimum dataset needed to treat a patient in an emergency. It is
 * deliberately scoped to one organization file: break-glass never opens files
 * from other organizations or bypasses patient consent for cross-org sharing.
 */
export async function loadEmergencyProfile(organizationPatientId: string) {
  const practice = await prisma.organizationPatient.findUnique({
    where: { id: organizationPatientId },
    select: {
      id: true,
      fileNumber: true,
      organizationId: true,
      patientProfileId: true,
      organization: { select: { id: true, name: true, timezone: true } },
      patientProfile: {
        select: {
          dateOfBirth: true,
          gender: true,
          bloodType: true,
          emergencyName: true,
          emergencyPhone: true,
          city: true,
          user: { select: { name: true, phone: true } },
        },
      },
    },
  });
  if (!practice) return null;

  const since = new Date(Date.now() - 180 * 24 * 60 * 60_000);
  const [allergies, conditions, medications, labOrders] = await Promise.all([
    prisma.allergy.findMany({
      where: { organizationPatientId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, substance: true, reaction: true, severity: true, createdAt: true },
    }),
    prisma.condition.findMany({
      where: { organizationPatientId, status: 'ACTIVE' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, code: true, name: true, onsetDate: true },
    }),
    prisma.medication.findMany({
      where: { organizationPatientId, isActive: true },
      orderBy: { startDate: 'desc' },
      select: { id: true, name: true, dose: true, frequency: true, route: true, startDate: true },
    }),
    prisma.labOrder.findMany({
      where: {
        organizationPatientId,
        orderedAt: { gte: since },
        results: { some: { flag: { not: null } } },
      },
      orderBy: { orderedAt: 'desc' },
      take: 5,
      select: {
        id: true,
        orderedAt: true,
        resultedAt: true,
        results: {
          where: { flag: { not: null } },
          select: {
            id: true,
            testName: true,
            value: true,
            unit: true,
            referenceRange: true,
            flag: true,
            resultedAt: true,
          },
        },
      },
    }),
  ]);

  return {
    file: {
      fileNumber: practice.fileNumber,
      organizationId: practice.organizationId,
      organizationName: practice.organization.name,
      timezone: practice.organization.timezone,
    },
    patient: {
      name: practice.patientProfile.user.name,
      phone: practice.patientProfile.user.phone,
      dateOfBirth: practice.patientProfile.dateOfBirth,
      gender: practice.patientProfile.gender,
      bloodType: practice.patientProfile.bloodType,
      emergencyName: practice.patientProfile.emergencyName,
      emergencyPhone: practice.patientProfile.emergencyPhone,
      city: practice.patientProfile.city,
    },
    allergies,
    conditions,
    medications,
    flaggedLabs: labOrders.map((order) => ({
      id: order.id,
      orderedAt: order.orderedAt,
      resultedAt: order.resultedAt,
      results: order.results,
    })),
    generatedAt: new Date(),
  };
}

/**
 * Only organization owners/admins may review break-glass usage. Reviewers see
 * the access log, reason, and timestamps — not the clinical content itself.
 */
export function canReviewEmergencyAccess(user: AuthenticatedUser, organizationId: string) {
  if (user.platformRole === 'SUPER_ADMIN') return true;
  const membership = user.memberships.find((item) => item.organizationId === organizationId);
  return Boolean(
    membership?.roles.some((role) => role === 'ORG_OWNER' || role === 'ORG_ADMIN'),
  );
}
