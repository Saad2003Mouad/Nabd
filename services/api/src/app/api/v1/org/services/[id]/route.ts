import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  durationMinutes: z.number().int().min(5).max(240).optional(),
  price: z.number().min(0).max(10_000_000).optional(),
  isActive: z.boolean().optional(),
  isBookable: z.boolean().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const tenant = await getTenantContext(request, 'org:write');
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const service = await prisma.organizationService.findFirst({
      where: { id, organizationId: tenant.organizationId },
      select: { id: true, code: true, isActive: true },
    });
    if (!service) return fail(404, 'NOT_FOUND', 'الخدمة غير موجودة');

    const updated = await prisma.organizationService.update({
      where: { id: service.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.durationMinutes !== undefined ? { durationMinutes: input.durationMinutes } : {}),
        ...(input.price !== undefined ? { price: input.price } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.isBookable !== undefined ? { isBookable: input.isBookable } : {}),
      },
    });

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action: input.isActive !== undefined && input.isActive !== service.isActive ? (input.isActive ? 'service.activated' : 'service.deactivated') : 'service.updated',
      entity: 'OrganizationService',
      entityId: service.id,
      metadata: { code: service.code, fields: Object.keys(input) },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
