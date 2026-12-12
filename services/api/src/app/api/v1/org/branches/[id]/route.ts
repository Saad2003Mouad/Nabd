import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  address: z.string().trim().max(300).optional(),
  city: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email().max(160).optional(),
  timezone: z.string().trim().min(3).max(60).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const tenant = await getTenantContext(request, 'org:write');
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const branch = await prisma.organizationBranch.findFirst({
      where: { id, organizationId: tenant.organizationId },
      select: { id: true, name: true, isActive: true, isPrimary: true },
    });
    if (!branch) return fail(404, 'NOT_FOUND', 'الفرع غير موجود');

    if (input.isActive === false) {
      if (branch.isPrimary) {
        return fail(409, 'PRIMARY_BRANCH', 'لا يمكن إيقاف الفرع الرئيسي');
      }
      const upcoming = await prisma.appointment.count({
        where: {
          branchId: branch.id,
          startAt: { gte: new Date() },
          status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
        },
      });
      if (upcoming > 0) {
        return fail(409, 'BRANCH_HAS_UPCOMING', `يوجد ${upcoming} موعد قادم في هذا الفرع. أعد جدولتها قبل الإيقاف.`);
      }
    }

    const updated = await prisma.organizationBranch.update({
      where: { id: branch.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action: input.isActive !== undefined && input.isActive !== branch.isActive
        ? input.isActive ? 'branch.activated' : 'branch.deactivated'
        : 'branch.updated',
      entity: 'OrganizationBranch',
      entityId: branch.id,
      metadata: { name: updated.name, fields: Object.keys(input) },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
