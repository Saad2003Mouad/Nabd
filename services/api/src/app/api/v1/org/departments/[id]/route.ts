import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(500).optional(),
    branchId: z.string().min(1).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((input) => Object.keys(input).length > 0, { message: 'لا توجد تغييرات مطلوبة' });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const tenant = await getTenantContext(request, 'org:write');
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const department = await prisma.department.findFirst({
      where: { id, organizationId: tenant.organizationId },
      select: { id: true, name: true, code: true, isActive: true, branchId: true },
    });
    if (!department) return fail(404, 'NOT_FOUND', 'القسم غير موجود');

    if (input.branchId) {
      const branch = await prisma.organizationBranch.findFirst({
        where: { id: input.branchId, organizationId: tenant.organizationId, isActive: true },
        select: { id: true },
      });
      if (!branch) return fail(422, 'BRANCH_NOT_FOUND', 'الفرع غير متوفر');
    }

    const updated = await prisma.department.update({
      where: { id: department.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.branchId !== undefined ? { branchId: input.branchId } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action:
        input.isActive !== undefined && input.isActive !== department.isActive
          ? input.isActive
            ? 'department.activated'
            : 'department.deactivated'
          : 'department.updated',
      entity: 'Department',
      entityId: department.id,
      metadata: {
        code: department.code,
        fromActive: department.isActive,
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
