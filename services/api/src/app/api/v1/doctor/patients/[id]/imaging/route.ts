import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';
import { ensureDraftEncounter, requireDoctorPatientPractice } from '@/lib/clinical';

const schema = z.object({
  modality: z.string().trim().min(2).max(80),
  bodyPart: z.string().trim().max(120).optional(),
  priority: z.enum(['ROUTINE', 'URGENT', 'STAT']).default('ROUTINE'),
  notes: z.string().trim().max(2000).optional(),
  encounterId: z.string().min(1).optional(),
  useDraftEncounter: z.boolean().default(true),
});

/** Orders an imaging study for the doctor's own patient. No report is invented. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    const practice = await requireDoctorPatientPractice(user, id);
    const input = schema.parse(await readJson(request));

    let encounterId: string | null = null;
    if (input.encounterId) {
      const encounter = await prisma.clinicalEncounter.findFirst({
        where: {
          id: input.encounterId,
          organizationId: practice.organizationId,
          organizationPatientId: practice.id,
          doctorProfileId: user.doctorProfileId!,
        },
        select: { id: true },
      });
      if (!encounter) return fail(404, 'ENCOUNTER_NOT_FOUND', 'الزيارة المحددة غير موجودة في هذا الملف');
      encounterId = encounter.id;
    } else if (input.useDraftEncounter) {
      const draft = await ensureDraftEncounter(user, practice);
      encounterId = draft.encounter.id;
    }

    const order = await prisma.imagingOrder.create({
      data: {
        organizationId: practice.organizationId,
        organizationPatientId: practice.id,
        doctorProfileId: user.doctorProfileId!,
        encounterId,
        modality: input.modality,
        bodyPart: input.bodyPart || null,
        priority: input.priority,
        notes: input.notes || null,
        status: 'ORDERED',
      },
      include: { organization: { select: { name: true } } },
    });

    await writeAudit({
      organizationId: practice.organizationId,
      actorUserId: user.id,
      action: 'imaging_order.created',
      entity: 'ImagingOrder',
      entityId: order.id,
      metadata: {
        organizationPatientId: practice.id,
        fileNumber: practice.fileNumber,
        modality: input.modality,
        priority: input.priority,
        encounterId,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(order, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
