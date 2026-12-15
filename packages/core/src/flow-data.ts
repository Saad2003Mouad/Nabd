import { prisma } from '@nabd/db';
import { buildHospitalFlow, type HospitalFlowSnapshot } from './clinical/hospital-flow';

/**
 * Database adapter for NABD Hospital Flow Intelligence. The analytics stay in
 * the pure `buildHospitalFlow` function; this adapter only selects the records
 * it needs from one organization.
 */
export async function loadHospitalFlow(
  organizationId: string,
  range: { dateKey: string; dayStart: Date; dayEnd: Date; timeZone: string; now?: Date },
): Promise<HospitalFlowSnapshot> {
  const { dateKey, dayStart, dayEnd, timeZone } = range;

  const [appointments, encounters, labOrders, imagingOrders, criticalLabResults] = await Promise.all([
    prisma.appointment.findMany({
      where: { organizationId, startAt: { gte: dayStart, lt: dayEnd } },
      take: 1_000,
      select: {
        id: true,
        status: true,
        startAt: true,
        endAt: true,
        doctorProfileId: true,
        branchId: true,
        doctorProfile: { select: { user: { select: { name: true } } } },
        branch: { select: { name: true } },
      },
    }),
    prisma.clinicalEncounter.findMany({
      where: {
        organizationId,
        OR: [
          { signedAt: { gte: dayStart, lt: dayEnd } },
          { status: { not: 'SIGNED' } },
        ],
      },
      take: 500,
      select: {
        id: true,
        status: true,
        createdAt: true,
        signedAt: true,
        appointmentId: true,
      },
    }),
    prisma.labOrder.findMany({
      where: {
        organizationId,
        OR: [
          { orderedAt: { gte: dayStart, lt: dayEnd } },
          { resultedAt: { gte: dayStart, lt: dayEnd } },
          { status: { in: ['ORDERED', 'COLLECTED', 'IN_PROGRESS'] } },
        ],
      },
      take: 1_000,
      select: {
        id: true,
        status: true,
        priority: true,
        orderedAt: true,
        resultedAt: true,
      },
    }),
    prisma.imagingOrder.findMany({
      where: {
        organizationId,
        OR: [
          { orderedAt: { gte: dayStart, lt: dayEnd } },
          { resultedAt: { gte: dayStart, lt: dayEnd } },
          { status: { in: ['ORDERED', 'COLLECTED', 'IN_PROGRESS'] } },
        ],
      },
      take: 1_000,
      select: {
        id: true,
        status: true,
        priority: true,
        orderedAt: true,
        resultedAt: true,
      },
    }),
    prisma.labResult.count({
      where: {
        labOrder: { organizationId },
        resultedAt: { gte: dayStart, lt: dayEnd },
        flag: { in: ['HH', 'LL', 'CRITICAL'] },
      },
    }),
  ]);

  return buildHospitalFlow({
    now: range.now,
    dateKey,
    timeZone,
    dayStart,
    dayEnd,
    appointments: appointments.map((appointment) => ({
      id: appointment.id,
      status: appointment.status,
      startAt: appointment.startAt,
      endAt: appointment.endAt,
      doctorProfileId: appointment.doctorProfileId,
      doctorName: appointment.doctorProfile.user.name,
      branchId: appointment.branchId,
      branchName: appointment.branch.name,
    })),
    encounters,
    labOrders,
    imagingOrders,
    criticalLabResults,
  });
}
