import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  action: z.enum(['SAVE', 'SIGN']).default('SAVE'),
  chiefComplaint: z.string().trim().max(2000).optional(),
  subjective: z.string().trim().max(8000).optional(),
  objective: z.string().trim().max(8000).optional(),
  assessment: z.string().trim().max(5000).optional(),
  plan: z.string().trim().max(5000).optional(),
  diagnoses: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'هذا الحساب ليس حساب طبيب');
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const encounter = await prisma.clinicalEncounter.findFirst({
      where: { id, doctorProfileId: user.doctorProfileId },
      select: { id: true, status: true, organizationId: true, organizationPatientId: true },
    });
    if (!encounter) return fail(404, 'NOT_FOUND', 'الزيارة غير موجودة');
    if (encounter.status === 'SIGNED' || encounter.status === 'AMENDED') {
      return fail(409, 'ALREADY_SIGNED', 'الزيارة موقعة بالفعل');
    }

    const signing = input.action === 'SIGN';
    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.clinicalEncounter.update({
        where: { id: encounter.id },
        data: {
          ...(input.chiefComplaint !== undefined ? { chiefComplaint: input.chiefComplaint || null } : {}),
          ...(input.subjective !== undefined ? { subjective: input.subjective || null } : {}),
          ...(input.objective !== undefined ? { objective: input.objective || null } : {}),
          ...(input.assessment !== undefined ? { assessment: input.assessment || null } : {}),
          ...(input.plan !== undefined ? { plan: input.plan || null } : {}),
          ...(signing
            ? { status: 'SIGNED' as const, signedAt: new Date(), signedById: user.id }
            : {}),
        },
      });

      if (input.diagnoses !== undefined) {
        const descriptions = [...new Set(input.diagnoses.map((item) => item.trim()).filter(Boolean))];
        await tx.diagnosis.deleteMany({ where: { encounterId: encounter.id } });
        if (descriptions.length) {
          await tx.diagnosis.createMany({
            data: descriptions.map((description, index) => ({
              encounterId: encounter.id,
              description,
              type: index === 0 ? 'PRIMARY' : 'SECONDARY',
            })),
          });
        }
      }

      return saved;
    });

    await writeAudit({
      organizationId: encounter.organizationId,
      actorUserId: user.id,
      action: signing ? 'encounter.signed' : 'encounter.draft_saved',
      entity: 'ClinicalEncounter',
      entityId: encounter.id,
      metadata: {
        from: encounter.status,
        fields: Object.keys(input).filter((key) => key !== 'action'),
        diagnosisCount: input.diagnoses?.length ?? undefined,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
