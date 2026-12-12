import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  sku: z.string().trim().min(1).max(60), name: z.string().trim().min(2).max(140), category: z.string().trim().max(80).optional(),
  unit: z.string().trim().min(1).max(24).default('unit'), branchId: z.string().min(1).nullable().optional(),
  reorderLevel: z.number().min(0).max(1_000_000_000).default(0), initialQuantity: z.number().min(0).max(1_000_000_000).default(0),
  unitCost: z.number().min(0).max(10_000_000).optional(), expiresAt: z.string().date().optional(),
});

export async function GET(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'inventory:read');
    const items = await prisma.inventoryItem.findMany({ where: { organizationId: tenant.organizationId, isActive: true }, orderBy: [{ quantity: 'asc' }, { name: 'asc' }], take: 250, include: { branch: { select: { id: true, name: true } }, movements: { orderBy: { createdAt: 'desc' }, take: 5 } } });
    return ok(items);
  } catch (error) { return handleError(error); }
}

export async function POST(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'inventory:write');
    const input = schema.parse(await readJson(request));
    if (input.branchId) {
      const branch = await prisma.organizationBranch.findFirst({ where: { id: input.branchId, organizationId: tenant.organizationId, isActive: true }, select: { id: true } });
      if (!branch) return fail(422, 'INVALID_BRANCH', 'الفرع غير موجود في المؤسسة الحالية');
    }
    const exists = await prisma.inventoryItem.findUnique({ where: { organizationId_sku: { organizationId: tenant.organizationId, sku: input.sku } }, select: { id: true } });
    if (exists) return fail(409, 'SKU_EXISTS', 'رمز الصنف مستخدم بالفعل');
    const organization = await prisma.organization.findUniqueOrThrow({ where: { id: tenant.organizationId }, select: { currency: true } });
    const item = await prisma.$transaction(async (tx) => {
      const created = await tx.inventoryItem.create({ data: { organizationId: tenant.organizationId, branchId: input.branchId ?? null, sku: input.sku, name: input.name, category: input.category || null, unit: input.unit, quantity: input.initialQuantity, reorderLevel: input.reorderLevel, unitCost: input.unitCost, currency: organization.currency, expiresAt: input.expiresAt ? new Date(`${input.expiresAt}T00:00:00.000Z`) : null } });
      if (input.initialQuantity > 0) await tx.stockMovement.create({ data: { itemId: created.id, userId: tenant.user.id, type: 'RECEIPT', quantityDelta: input.initialQuantity, note: 'Initial stock' } });
      return created;
    });
    await writeAudit({ organizationId: tenant.organizationId, actorUserId: tenant.user.id, action: 'inventory.item.created', entity: 'InventoryItem', entityId: item.id, metadata: { sku: item.sku, initialQuantity: input.initialQuantity }, ip: clientIp(request), userAgent: request.headers.get('user-agent') });
    return ok(item, { status: 201 });
  } catch (error) { return handleError(error); }
}
