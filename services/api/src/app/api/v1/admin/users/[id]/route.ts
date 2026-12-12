import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requirePlatformAdmin } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  action: z.enum(['SUSPEND', 'ACTIVATE']),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requirePlatformAdmin(request);
    if (admin.platformRole !== 'SUPER_ADMIN') {
      return fail(403, 'PERMISSION_DENIED', 'إدارة المستخدمين تتطلب صلاحية مشرف المنصة');
    }
    const { id } = await params;
    const input = schema.parse(await readJson(request));
    if (id === admin.id && input.action === 'SUSPEND') {
      return fail(422, 'CANNOT_SUSPEND_SELF', 'لا يمكنك إيقاف حسابك الحالي');
    }

    const user = await prisma.user.findUnique({ where: { id }, select: { id: true, status: true, email: true } });
    if (!user) return fail(404, 'NOT_FOUND', 'المستخدم غير موجود');

    const status = input.action === 'SUSPEND' ? 'SUSPENDED' : 'ACTIVE';
    await prisma.user.update({ where: { id: user.id }, data: { status } });
    if (input.action === 'SUSPEND') {
      await prisma.userSession.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
    }

    await writeAudit({
      actorUserId: admin.id,
      action: input.action === 'SUSPEND' ? 'user.suspended' : 'user.activated',
      entity: 'User',
      entityId: user.id,
      metadata: { email: user.email, from: user.status, to: status },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ id: user.id, status });
  } catch (error) {
    return handleError(error);
  }
}
