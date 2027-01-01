import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(500).optional(),
    type: z.enum(['CONSULTATION', 'FOLLOW_UP', 'CHECKUP', 'PROCEDURE', 'TELEMEDICINE', 'LAB', 'IMAGING']).optional(),
    durationMinutes: z.number().int().min(5).max(240).optional(),
    price: z.number().min(0).max(10_000_000).optional(),
    departmentId: z.string().min(1).nullable().optional(),
    isActive: z.boolean().optional(),
    isBookable: z.boolean().optional(),
  })
  .refine((input) => Object.keys(input).length > 0, { message: 'لا توجد تغييرات مطلوبة' });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const tenant = await getTenantContext(request, 'org:write');
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const service = await prisma.organizationService.findFirst({
      where: { id, organizationId: tenant.organizationId },
      select: { id: true, code: true, isActive: true, departmentId: true },
    });
    if (!service) return fail(404, 'NOT_FOUND', 'الخدمة غير موجودة');

    if (input.departmentId) {
      const department = await prisma.department.findFirst({
        where: { id: input.departmentId, organizationId: tenant.organizationId },
        select: { id: true, isActive: true },
      });
      if (!department) return fail(422, 'DEPARTMENT_NOT_FOUND', 'القسم غير متوفر في هذه المؤسسة');
      if (!department.isActive && input.departmentId !== service.departmentId) {
        return fail(422, 'DEPARTMENT_INACTIVE', 'القسم المحدد موقوف؛ اختر قسمًا نشطًا');
      }
    }

    const updated = await prisma.organizationService.update({
      where: { id: service.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.durationMinutes !== undefined ? { durationMinutes: input.durationMinutes } : {}),
        ...(input.price !== undefined ? { price: input.price } : {}),
        ...(input.departmentId !== undefined ? { departmentId: input.departmentId } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.isBookable !== undefined ? { isBookable: input.isBookable } : {}),
      },
      include: { department: { select: { id: true, name: true } } },
    });

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action:
        input.isActive !== undefined && input.isActive !== service.isActive
          ? input.isActive
            ? 'service.activated'
            : 'service.deactivated'
          : 'service.updated',
      entity: 'OrganizationService',
      entityId: service.id,
      metadata: {
        code: service.code,
        fromActive: service.isActive,
        toActive: updated.isActive,
        fields: Object.keys(input),
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
