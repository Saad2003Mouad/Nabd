import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { fail, handleError, ok } from '@/lib/http';

/**
 * Active prescription items for the signed-in patient, including personal
 * dose reminders and recorded doses. Only issued or dispensed prescriptions
 * belonging to this patient are returned; no organization override is
 * accepted. Expired courses are filtered out with the same rule used by the
 * web portal so both clients show the same medication list.
 */
export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذا الحساب ليس حساب مريض');

    const prescriptions = await prisma.prescription.findMany({
      where: {
        organizationPatient: { patientProfileId: user.patientProfileId },
        status: { in: ['ISSUED', 'DISPENSED'] },
      },
      orderBy: { issuedAt: 'desc' },
      take: 50,
      select: {
        id: true,
        issuedAt: true,
        createdAt: true,
        organization: { select: { name: true } },
        items: {
          select: {
            id: true,
            medicationName: true,
            strength: true,
            dose: true,
            frequency: true,
            route: true,
            durationDays: true,
            instructions: true,
            reminder: {
              select: {
                id: true,
                timesOfDay: true,
                timezone: true,
                enabled: true,
                doses: {
                  orderBy: { scheduledAt: 'desc' },
                  take: 60,
                  select: { id: true, scheduledAt: true, status: true, recordedAt: true },
                },
              },
            },
          },
        },
      },
    });

    const items = prescriptions.flatMap((prescription) => {
      const issuedAt = prescription.issuedAt ?? prescription.createdAt;
      const ended =
        prescription.items.length > 0 &&
        prescription.items.every(
          (item) => item.durationDays && Date.now() > issuedAt.getTime() + item.durationDays * 86_400_000,
        );
      if (ended) return [];
      return prescription.items.map((item) => ({
        ...item,
        prescriptionId: prescription.id,
        issuedAt,
        organizationName: prescription.organization.name,
      }));
    });

    return ok({ items, serverTime: new Date().toISOString() });
  } catch (error) {
    return handleError(error);
  }
}
