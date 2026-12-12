import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  status: z.enum(['COLLECTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(),
  findings: z.string().trim().max(8000).optional(),
  impression: z.string().trim().max(4000).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const tenant = await getTenantContext(request, 'clinical:write');
    const { id } = await params;
    const input = schema.parse(await readJson(request));
    const hasReport = Boolean(input.findings || input.impression);
    if (!input.status && !hasReport) return fail(422, 'EMPTY_UPDATE', 'أدخل التقرير أو حالة الطلب');
    const order = await prisma.imagingOrder.findFirst({ where: { id, organizationId: tenant.organizationId }, select: { id: true, status: true } });
    if (!order) return fail(404, 'NOT_FOUND', 'طلب الأشعة غير موجود');
    if (input.status === 'COMPLETED' && !hasReport) {
      const existing = await prisma.imagingResult.count({ where: { imagingOrderId: order.id } });
      if (!existing) return fail(422, 'REPORT_REQUIRED', 'أدخل تقريرًا قبل إكمال الطلب');
    }
    const updated = await prisma.$transaction(async (tx) => {
      if (hasReport) await tx.imagingResult.create({ data: { imagingOrderId: order.id, findings: input.findings || null, impression: input.impression || null, resultedById: tenant.user.id } });
      return tx.imagingOrder.update({ where: { id: order.id }, data: { ...(input.status ? { status: input.status } : {}), ...(input.status === 'COMPLETED' ? { resultedAt: new Date() } : {}) }, include: { results: true } });
    });
    await writeAudit({ organizationId: tenant.organizationId, actorUserId: tenant.user.id, action: 'imaging_order.updated', entity: 'ImagingOrder', entityId: order.id, metadata: { from: order.status, to: updated.status, reportAdded: hasReport }, ip: clientIp(request), userAgent: request.headers.get('user-agent') });
    return ok(updated);
  } catch (error) { return handleError(error); }
}
