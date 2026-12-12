import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  action: z.literal('SIGN'),
  assessment: z.string().trim().max(5000).optional(),
  plan: z.string().trim().max(5000).optional(),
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
    if (encounter.status === 'SIGNED') return fail(409, 'ALREADY_SIGNED', 'الزيارة موقعة بالفعل');

    const updated = await prisma.clinicalEncounter.update({
      where: { id: encounter.id },
      data: {
        status: 'SIGNED',
        signedAt: new Date(),
        signedById: user.id,
        ...(input.assessment !== undefined ? { assessment: input.assessment } : {}),
        ...(input.plan !== undefined ? { plan: input.plan } : {}),
      },
    });

    await writeAudit({
      organizationId: encounter.organizationId,
      actorUserId: user.id,
      action: 'encounter.signed',
      entity: 'ClinicalEncounter',
      entityId: encounter.id,
      metadata: { from: encounter.status },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
