import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';
import { ensureDraftEncounter, requireDoctorPatientPractice } from '@/lib/clinical';

const schema = z.object({
  tests: z.array(z.string().trim().min(1).max(120)).min(1).max(30),
  priority: z.enum(['ROUTINE', 'URGENT', 'STAT']).default('ROUTINE'),
  notes: z.string().trim().max(2000).optional(),
  encounterId: z.string().min(1).optional(),
  useDraftEncounter: z.boolean().default(true),
});

/** Orders laboratory tests for the doctor's own patient. No result is invented. */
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

    const tests = [...new Set(input.tests.map((test) => test.trim()).filter(Boolean))];
    const order = await prisma.labOrder.create({
      data: {
        organizationId: practice.organizationId,
        organizationPatientId: practice.id,
        doctorProfileId: user.doctorProfileId!,
        encounterId,
        status: 'ORDERED',
        priority: input.priority,
        testNames: tests,
        notes: input.notes || null,
      },
      include: { organization: { select: { name: true } } },
    });

    await writeAudit({
      organizationId: practice.organizationId,
      actorUserId: user.id,
      action: 'lab_order.created',
      entity: 'LabOrder',
      entityId: order.id,
      metadata: {
        organizationPatientId: practice.id,
        fileNumber: practice.fileNumber,
        testCount: tests.length,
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
