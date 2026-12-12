import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  status: z.enum(['COLLECTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(),
  results: z.array(z.object({
    testName: z.string().trim().min(1).max(120),
    value: z.string().trim().max(500).optional(),
    unit: z.string().trim().max(40).optional(),
    referenceRange: z.string().trim().max(120).optional(),
    flag: z.enum(['LOW', 'NORMAL', 'HIGH', 'CRITICAL', 'ABNORMAL']).optional(),
  })).min(1).max(40).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const tenant = await getTenantContext(request, 'clinical:write');
    const { id } = await params;
    const input = schema.parse(await readJson(request));
    if (!input.status && !input.results?.length) return fail(422, 'EMPTY_UPDATE', 'أدخل نتيجة أو حالة جديدة');
    const order = await prisma.labOrder.findFirst({ where: { id, organizationId: tenant.organizationId }, select: { id: true, status: true } });
    if (!order) return fail(404, 'NOT_FOUND', 'طلب التحليل غير موجود');
    if (input.status === 'COMPLETED' && !input.results?.length) {
      const hasResults = await prisma.labResult.count({ where: { labOrderId: order.id } });
      if (!hasResults) return fail(422, 'RESULT_REQUIRED', 'أدخل نتيجة واحدة على الأقل قبل إكمال الطلب');
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (input.results?.length) await tx.labResult.createMany({ data: input.results.map((result) => ({ labOrderId: id, testName: result.testName, value: result.value || null, unit: result.unit || null, referenceRange: result.referenceRange || null, flag: result.flag || null, resultedById: tenant.user.id })) });
      return tx.labOrder.update({ where: { id }, data: { ...(input.status ? { status: input.status } : {}), ...(input.status === 'COMPLETED' ? { resultedAt: new Date() } : {}) }, include: { results: true } });
    });

    await writeAudit({ organizationId: tenant.organizationId, actorUserId: tenant.user.id, action: 'lab_order.updated', entity: 'LabOrder', entityId: id, metadata: { from: order.status, to: updated.status, resultsAdded: input.results?.length ?? 0 }, ip: clientIp(request), userAgent: request.headers.get('user-agent') });
    return ok(updated);
  } catch (error) { return handleError(error); }
}
