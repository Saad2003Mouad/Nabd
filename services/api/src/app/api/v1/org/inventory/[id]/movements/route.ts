import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({ type: z.enum(['RECEIPT', 'ISSUE', 'ADJUSTMENT', 'WASTE']), quantity: z.number().positive().max(1_000_000_000), direction: z.enum(['INCREASE', 'DECREASE']).optional(), note: z.string().trim().max(300).optional() }).superRefine((value, ctx) => {
  if (value.type === 'ADJUSTMENT' && !value.direction) ctx.addIssue({ code: 'custom', path: ['direction'], message: 'حدد اتجاه التسوية' });
  if (value.type !== 'ADJUSTMENT' && value.direction) ctx.addIssue({ code: 'custom', path: ['direction'], message: 'الاتجاه يستخدم للتسوية فقط' });
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const tenant = await getTenantContext(request, 'inventory:write');
    const { id } = await params;
    const input = schema.parse(await readJson(request));
    const item = await prisma.inventoryItem.findFirst({ where: { id, organizationId: tenant.organizationId, isActive: true }, select: { id: true, quantity: true, sku: true, name: true } });
    if (!item) return fail(404, 'ITEM_NOT_FOUND', 'الصنف غير موجود');
    const positive = input.type === 'RECEIPT' || (input.type === 'ADJUSTMENT' && input.direction === 'INCREASE');
    const delta = positive ? input.quantity : -input.quantity;
    const updated = await prisma.$transaction(async (tx) => {
      const changed = await tx.inventoryItem.updateMany({ where: { id: item.id, organizationId: tenant.organizationId, ...(delta < 0 ? { quantity: { gte: input.quantity } } : {}) }, data: { quantity: delta < 0 ? { decrement: input.quantity } : { increment: input.quantity } } });
      if (changed.count !== 1) throw new Error('INSUFFICIENT_STOCK');
      const movement = await tx.stockMovement.create({ data: { itemId: item.id, userId: tenant.user.id, type: input.type, quantityDelta: delta, note: input.note || null } });
      const result = await tx.inventoryItem.findUniqueOrThrow({ where: { id: item.id }, select: { id: true, quantity: true, reorderLevel: true } });
      return { movement, item: result };
    }, { isolationLevel: 'Serializable' });
    await writeAudit({ organizationId: tenant.organizationId, actorUserId: tenant.user.id, action: `inventory.stock.${input.type.toLowerCase()}`, entity: 'InventoryItem', entityId: item.id, metadata: { sku: item.sku, quantityDelta: delta, quantity: Number(updated.item.quantity) }, ip: clientIp(request), userAgent: request.headers.get('user-agent') });
    return ok(updated);
  } catch (error) {
    if (error instanceof Error && error.message === 'INSUFFICIENT_STOCK') return fail(409, 'INSUFFICIENT_STOCK', 'الكمية المتاحة لا تكفي للصرف أو الإتلاف');
    return handleError(error);
  }
}
