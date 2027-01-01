import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z
  .object({
    name: z.string().trim().min(2).max(140).optional(),
    category: z.string().trim().max(80).nullable().optional(),
    unit: z.string().trim().min(1).max(24).optional(),
    branchId: z.string().min(1).nullable().optional(),
    reorderLevel: z.number().min(0).max(1_000_000_000).optional(),
    unitCost: z.number().min(0).max(10_000_000).nullable().optional(),
    expiresAt: z.string().date().nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((input) => Object.keys(input).length > 0, { message: 'لا توجد تغييرات مطلوبة' });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const tenant = await getTenantContext(request, 'inventory:write');
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const item = await prisma.inventoryItem.findFirst({
      where: { id, organizationId: tenant.organizationId },
      select: { id: true, sku: true, name: true, isActive: true, quantity: true },
    });
    if (!item) return fail(404, 'ITEM_NOT_FOUND', 'الصنف غير موجود');

    if (input.branchId) {
      const branch = await prisma.organizationBranch.findFirst({
        where: { id: input.branchId, organizationId: tenant.organizationId, isActive: true },
        select: { id: true },
      });
      if (!branch) return fail(422, 'INVALID_BRANCH', 'الفرع غير موجود في المؤسسة الحالية');
    }

    const updated = await prisma.inventoryItem.update({
      where: { id: item.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.category !== undefined ? { category: input.category?.trim() || null } : {}),
        ...(input.unit !== undefined ? { unit: input.unit } : {}),
        ...(input.branchId !== undefined ? { branchId: input.branchId } : {}),
        ...(input.reorderLevel !== undefined ? { reorderLevel: input.reorderLevel } : {}),
        ...(input.unitCost !== undefined ? { unitCost: input.unitCost } : {}),
        ...(input.expiresAt !== undefined
          ? { expiresAt: input.expiresAt ? new Date(`${input.expiresAt}T00:00:00.000Z`) : null }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action:
        input.isActive !== undefined && input.isActive !== item.isActive
          ? input.isActive
            ? 'inventory.item.activated'
            : 'inventory.item.deactivated'
          : 'inventory.item.updated',
      entity: 'InventoryItem',
      entityId: item.id,
      metadata: {
        sku: item.sku,
        fromActive: item.isActive,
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
