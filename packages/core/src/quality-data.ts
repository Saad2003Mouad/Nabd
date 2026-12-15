import { prisma } from '@nabd/db';
import { buildQualitySafety, type QualitySafetySnapshot } from './clinical/quality-safety';

const DAY = 24 * 60 * 60 * 1_000;
const ABNORMAL_FLAGS = ['LOW', 'HIGH', 'CRITICAL', 'ABNORMAL', 'HH', 'LL'];

/**
 * Database adapter for NABD Quality & Safety Intelligence. Only process data
 * recorded in this organization and period is loaded; the pure builder owns
 * every threshold, denominator, and limitation.
 */
export async function loadQualitySafety(
  organizationId: string,
  periodDays: number,
  now: Date = new Date(),
): Promise<QualitySafetySnapshot> {
  const since = new Date(now.getTime() - periodDays * DAY);

  const [encounters, medicationPatients, labResults, prescriptions, emergencyAccesses] = await Promise.all([
    prisma.clinicalEncounter.findMany({
      where: { organizationId, status: 'SIGNED', signedAt: { gte: since } },
      orderBy: { signedAt: 'desc' },
      take: 2_000,
      select: {
        id: true,
        organizationPatientId: true,
        createdAt: true,
        signedAt: true,
        chiefComplaint: true,
        assessment: true,
        plan: true,
        organizationPatient: {
          select: {
            fileNumber: true,
            patientProfile: { select: { user: { select: { name: true } } } },
          },
        },
      },
    }),
    prisma.organizationPatient.findMany({
      where: {
        organizationId,
        status: 'ACTIVE',
        medications: { some: { isActive: true } },
      },
      orderBy: { fileNumber: 'asc' },
      take: 5_000,
      select: {
        id: true,
        fileNumber: true,
        patientProfile: { select: { user: { select: { name: true } } } },
        _count: {
          select: {
            allergies: true,
            medications: { where: { isActive: true } },
          },
        },
      },
    }),
    prisma.labResult.findMany({
      where: {
        labOrder: { organizationId },
        resultedAt: { gte: since },
        flag: { in: ABNORMAL_FLAGS },
      },
      orderBy: { resultedAt: 'desc' },
      take: 1_000,
      select: {
        id: true,
        testName: true,
        value: true,
        unit: true,
        flag: true,
        resultedAt: true,
        labOrder: {
          select: {
            organizationPatientId: true,
            organizationPatient: {
              select: {
                fileNumber: true,
                patientProfile: { select: { user: { select: { name: true } } } },
              },
            },
          },
        },
      },
    }),
    prisma.prescription.findMany({
      where: {
        organizationId,
        status: { in: ['ISSUED', 'DISPENSED'] },
        issuedAt: { gte: since },
      },
      orderBy: { issuedAt: 'desc' },
      take: 1_000,
      select: {
        id: true,
        organizationPatientId: true,
        issuedAt: true,
        items: { select: { dose: true, frequency: true, durationDays: true } },
        organizationPatient: {
          select: {
            fileNumber: true,
            patientProfile: { select: { user: { select: { name: true } } } },
          },
        },
      },
    }),
    prisma.emergencyAccess.findMany({
      where: { organizationId, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: 500,
      select: {
        id: true,
        organizationPatientId: true,
        reason: true,
        createdAt: true,
        reviewedAt: true,
        expiresAt: true,
        organizationPatient: {
          select: {
            fileNumber: true,
            patientProfile: { select: { user: { select: { name: true } } } },
          },
        },
        actor: { select: { name: true } },
      },
    }),
  ]);

  const patientIds = [...new Set(labResults.map((result) => result.labOrder.organizationPatientId))];
  const followUps = patientIds.length
    ? (
        await prisma.clinicalEncounter.findMany({
          where: {
            organizationId,
            status: 'SIGNED',
            organizationPatientId: { in: patientIds },
            signedAt: { gte: since },
          },
          select: { organizationPatientId: true, signedAt: true },
          take: 3_000,
        })
      ).flatMap((row) =>
        row.signedAt ? [{ organizationPatientId: row.organizationPatientId, signedAt: row.signedAt }] : [],
      )
    : [];

  return buildQualitySafety({
    periodDays,
    now,
    encounters: encounters.flatMap((row) =>
      row.signedAt
        ? [
            {
              id: row.id,
              organizationPatientId: row.organizationPatientId,
              patientName: row.organizationPatient.patientProfile.user.name,
              fileNumber: row.organizationPatient.fileNumber,
              createdAt: row.createdAt,
              signedAt: row.signedAt,
              chiefComplaint: row.chiefComplaint,
              assessment: row.assessment,
              plan: row.plan,
            },
          ]
        : [],
    ),
    medicationPatients: medicationPatients.map((row) => ({
      organizationPatientId: row.id,
      patientName: row.patientProfile.user.name,
      fileNumber: row.fileNumber,
      allergyCount: row._count.allergies,
      activeMedicationCount: row._count.medications,
    })),
    abnormalLabs: labResults.map((row) => ({
      id: row.id,
      organizationPatientId: row.labOrder.organizationPatientId,
      patientName: row.labOrder.organizationPatient.patientProfile.user.name,
      fileNumber: row.labOrder.organizationPatient.fileNumber,
      testName: row.testName,
      value: row.value,
      unit: row.unit,
      flag: row.flag,
      resultedAt: row.resultedAt,
    })),
    followUps,
    prescriptions: prescriptions.flatMap((row) =>
      row.issuedAt
        ? [
            {
              id: row.id,
              organizationPatientId: row.organizationPatientId,
              patientName: row.organizationPatient.patientProfile.user.name,
              fileNumber: row.organizationPatient.fileNumber,
              issuedAt: row.issuedAt,
              items: row.items,
            },
          ]
        : [],
    ),
    emergencyAccesses: emergencyAccesses.map((row) => ({
      id: row.id,
      organizationPatientId: row.organizationPatientId,
      patientName: row.organizationPatient.patientProfile.user.name,
      fileNumber: row.organizationPatient.fileNumber,
      actorName: row.actor.name,
      reason: row.reason,
      createdAt: row.createdAt,
      reviewedAt: row.reviewedAt,
      expiresAt: row.expiresAt,
    })),
  });
}
