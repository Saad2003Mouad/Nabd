import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requireSession } from '@nabd/auth';
import { buildMedicationSafety, getPatientChart, loadApprovedMedicationKnowledge, writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';
import { withIdempotency } from '@/lib/idempotency';
import { ensureDraftEncounter, requireDoctorPatientPractice } from '@/lib/clinical';

const itemSchema = z.object({
  medicationName: z.string().trim().min(2).max(200),
  strength: z.string().trim().max(80).optional(),
  dose: z.string().trim().max(80).optional(),
  frequency: z.string().trim().max(120).optional(),
  route: z.string().trim().max(60).optional(),
  durationDays: z.coerce.number().int().min(1).max(365).optional(),
  quantity: z.string().trim().max(80).optional(),
  instructions: z.string().trim().max(500).optional(),
});

const schema = z.object({
  items: z.array(itemSchema).min(1).max(20),
  notes: z.string().trim().max(2000).optional(),
  encounterId: z.string().min(1).optional(),
  issue: z.boolean().default(false),
  acknowledgeSafety: z.boolean().default(false),
});

/**
 * Creates a prescription for the doctor's own patient. The prescription is
 * linked to the open draft visit (or a chosen encounter) and can be saved as a
 * draft or issued. Issuing a prescription with a high-severity safety warning
 * requires an explicit acknowledgement; content is never auto-prescribed.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    const practice = await requireDoctorPatientPractice(user, id);
    const input = schema.parse(await readJson(request));

    let encounterId = input.encounterId;
    if (encounterId) {
      const encounter = await prisma.clinicalEncounter.findFirst({
        where: {
          id: encounterId,
          organizationId: practice.organizationId,
          organizationPatientId: practice.id,
          doctorProfileId: user.doctorProfileId!,
        },
        select: { id: true },
      });
      if (!encounter) return fail(404, 'ENCOUNTER_NOT_FOUND', 'الزيارة المحددة غير موجودة في هذا الملف');
    } else {
      const draft = await ensureDraftEncounter(user, practice);
      encounterId = draft.encounter.id;
    }

    const chart = await getPatientChart(practice.patientProfileId, practice.organizationId, user.id);
    const otherDrafts = await prisma.prescription.findMany({
      where: {
        organizationId: practice.organizationId,
        organizationPatientId: practice.id,
        status: 'DRAFT',
      },
      select: {
        id: true,
        status: true,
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
      },
    });
    const proposed = {
      id: 'proposed-prescription',
      status: 'ISSUED',
      issuedAt: new Date(),
      items: input.items.map((item, index) => ({
        id: `proposed-${index}`,
        medicationName: item.medicationName,
        dose: item.dose ?? item.strength ?? null,
        frequency: item.frequency ?? null,
        durationDays: item.durationDays ?? null,
      })),
    };
    const knowledge = await loadApprovedMedicationKnowledge(prisma);
    const safety = buildMedicationSafety({
      patient: {
        id: practice.patientProfileId,
        name: practice.patientProfile.user.name,
        dateOfBirth: practice.patientProfile.dateOfBirth,
        gender: practice.patientProfile.gender,
        bloodType: practice.patientProfile.bloodType,
      },
      allergies: chart.allergies,
      conditions: chart.conditions,
      medications: chart.medications,
      prescriptions: [...chart.prescriptions, ...otherDrafts, proposed],
      labs: chart.labs,
      knowledge,
    });

    const highWarnings = safety.checks.filter((check) => check.severity === 'high');
    if (input.issue && highWarnings.length && !input.acknowledgeSafety) {
      return fail(
        409,
        'SAFETY_REVIEW_REQUIRED',
        'توجد تحذيرات دوائية عالية الخطورة تحتاج مراجعة صريحة قبل الإصدار',
        {
          warnings: highWarnings,
          coverage: safety.coverage,
        },
      );
    }

    const { data: result, replayed } = await withIdempotency(
      request,
      {
        userId: user.id,
        organizationId: practice.organizationId,
        endpoint: `POST:/api/v1/doctor/patients/${id}/prescriptions`,
        payload: input,
      },
      async () => {
        const created = await prisma.prescription.create({
          data: {
            organizationId: practice.organizationId,
            encounterId,
            organizationPatientId: practice.id,
            doctorProfileId: user.doctorProfileId!,
            status: input.issue ? 'ISSUED' : 'DRAFT',
            issuedAt: input.issue ? new Date() : null,
            notes: input.notes || null,
            items: {
              create: input.items.map((item) => ({
                medicationName: item.medicationName,
                strength: item.strength || null,
                dose: item.dose || null,
                frequency: item.frequency || null,
                route: item.route || null,
                durationDays: item.durationDays ?? null,
                quantity: item.quantity || null,
                instructions: item.instructions || null,
              })),
            },
          },
          include: { items: true, organization: { select: { name: true } } },
        });

        await writeAudit({
          organizationId: practice.organizationId,
          actorUserId: user.id,
          action: input.issue ? 'prescription.issued' : 'prescription.draft_created',
          entity: 'Prescription',
          entityId: created.id,
          metadata: {
            organizationPatientId: practice.id,
            fileNumber: practice.fileNumber,
            encounterId,
            itemCount: created.items.length,
            safetyWarnings: highWarnings.map((warning) => warning.key),
            safetyAcknowledged: highWarnings.length ? input.acknowledgeSafety : undefined,
          },
          ip: clientIp(request),
          userAgent: request.headers.get('user-agent'),
        });

        return {
          prescription: created,
          encounterId,
          warnings: safety.checks,
          coverage: safety.coverage,
        };
      },
    );

    return ok(result, {
      status: replayed ? 200 : 201,
      ...(replayed ? { headers: { 'x-idempotent-replay': 'true' } } : {}),
    });
  } catch (error) {
    return handleError(error);
  }
}
