import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requireSession } from '@nabd/auth';
import { buildMedicationSafety, getPatientChart, loadApprovedMedicationKnowledge, writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  action: z.enum(['ISSUE', 'CANCEL']),
  acknowledgeSafety: z.boolean().default(false),
});

/**
 * Issues or cancels a draft prescription. The doctor identity is always taken
 * from the session; the client cannot issue someone else's draft. Issuing
 * re-runs the curated medication-safety check so a draft written earlier
 * cannot bypass warnings after the medication list changes.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'هذا الحساب ليس حساب طبيب');
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const prescription = await prisma.prescription.findFirst({
      where: { id, doctorProfileId: user.doctorProfileId },
      select: {
        id: true,
        status: true,
        organizationId: true,
        organizationPatientId: true,
        createdAt: true,
        items: {
          select: {
            id: true,
            medicationName: true,
            dose: true,
            frequency: true,
            durationDays: true,
          },
        },
        organizationPatient: {
          select: {
            patientProfileId: true,
            patientProfile: {
              select: {
                dateOfBirth: true,
                gender: true,
                bloodType: true,
                user: { select: { name: true } },
              },
            },
          },
        },
      },
    });
    if (!prescription) return fail(404, 'NOT_FOUND', 'الوصفة غير موجودة');

    if (input.action === 'ISSUE' && prescription.status !== 'DRAFT') {
      return fail(409, 'INVALID_STATUS', 'لا يمكن إصدار وصفة ليست مسودة');
    }
    if (input.action === 'CANCEL' && prescription.status === 'CANCELLED') {
      return fail(409, 'INVALID_STATUS', 'الوصفة ملغاة بالفعل');
    }

    let warnings: Awaited<ReturnType<typeof buildMedicationSafety>>['checks'] | undefined;
    let coverage: Awaited<ReturnType<typeof buildMedicationSafety>>['coverage'] | undefined;

    if (input.action === 'ISSUE') {
      const chart = await getPatientChart(
        prescription.organizationPatient.patientProfileId,
        prescription.organizationId,
        user.id,
      );
      const proposed = {
        id: prescription.id,
        status: 'ISSUED',
        issuedAt: new Date(),
        createdAt: prescription.createdAt,
        items: prescription.items,
      };
      const knowledge = await loadApprovedMedicationKnowledge(prisma);
      const safety = buildMedicationSafety({
        patient: {
          id: prescription.organizationPatient.patientProfileId,
          name: prescription.organizationPatient.patientProfile.user.name,
          dateOfBirth: prescription.organizationPatient.patientProfile.dateOfBirth,
          gender: prescription.organizationPatient.patientProfile.gender,
          bloodType: prescription.organizationPatient.patientProfile.bloodType,
        },
        allergies: chart.allergies,
        conditions: chart.conditions,
        medications: chart.medications,
        prescriptions: [...chart.prescriptions.filter((item) => item.id !== prescription.id), proposed],
        labs: chart.labs,
        knowledge,
      });
      warnings = safety.checks;
      coverage = safety.coverage;
      const highWarnings = safety.checks.filter((check) => check.severity === 'high');
      if (highWarnings.length && !input.acknowledgeSafety) {
        return fail(
          409,
          'SAFETY_REVIEW_REQUIRED',
          'توجد تحذيرات دوائية عالية الخطورة تحتاج مراجعة صريحة قبل الإصدار',
          { warnings: highWarnings, coverage: safety.coverage },
        );
      }
    }

    const updated = await prisma.prescription.update({
      where: { id: prescription.id },
      data:
        input.action === 'ISSUE'
          ? { status: 'ISSUED', issuedAt: new Date() }
          : { status: 'CANCELLED' },
      include: { items: true },
    });

    await writeAudit({
      organizationId: prescription.organizationId,
      actorUserId: user.id,
      action: input.action === 'ISSUE' ? 'prescription.issued' : 'prescription.cancelled',
      entity: 'Prescription',
      entityId: prescription.id,
      metadata: {
        from: prescription.status,
        organizationPatientId: prescription.organizationPatientId,
        safetyWarnings: warnings?.filter((warning) => warning.severity === 'high').map((warning) => warning.key),
        safetyAcknowledged: input.action === 'ISSUE' ? input.acknowledgeSafety : undefined,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ prescription: updated, warnings, coverage });
  } catch (error) {
    return handleError(error);
  }
}
