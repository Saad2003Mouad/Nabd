import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { buildMedicationSafety, loadApprovedMedicationKnowledge, writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, handleError, ok, readJson } from '@/lib/http';
import { requireDoctorPatientAccess } from '@/lib/clinical';

const bodySchema = z.object({
  organizationId: z.string().min(1),
  items: z
    .array(
      z.object({
        medicationName: z.string().trim().min(2).max(160),
        dose: z.string().trim().max(80).optional(),
        frequency: z.string().trim().max(80).optional(),
      }),
    )
    .min(1)
    .max(20),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    const input = bodySchema.parse(await readJson(request));
    const { practice, chart } = await requireDoctorPatientAccess(user, id, input.organizationId);

    const proposed = {
      id: 'proposed-order',
      status: 'ISSUED',
      issuedAt: new Date().toISOString(),
      items: input.items.map((item, index) => ({
        id: `proposed-${index}`,
        medicationName: item.medicationName,
        dose: item.dose ?? null,
        frequency: item.frequency ?? null,
        durationDays: null,
      })),
    };

    const knowledge = await loadApprovedMedicationKnowledge(prisma);
    const safety = buildMedicationSafety({
      patient: {
        id: practice.patientProfile.id,
        dateOfBirth: practice.patientProfile.dateOfBirth,
        gender: practice.patientProfile.gender,
        bloodType: practice.patientProfile.bloodType,
      },
      allergies: chart.allergies,
      conditions: chart.conditions,
      medications: chart.medications,
      prescriptions: [...chart.prescriptions, proposed],
      labs: chart.labs,
      knowledge,
    });

    await writeAudit({
      organizationId: input.organizationId,
      actorUserId: user.id,
      action: 'clinical.medication_check.run',
      entity: 'PatientProfile',
      entityId: id,
      metadata: {
        itemCount: input.items.length,
        checkCount: safety.checks.length,
        highSeverity: safety.checks.filter((check) => check.severity === 'high').length,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ safety });
  } catch (error) {
    return handleError(error);
  }
}
