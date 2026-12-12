import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { fail, handleError, ok } from '@/lib/http';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    const notification = await prisma.notification.findFirst({ where: { id, userId: user.id }, select: { id: true } });
    if (!notification) return fail(404, 'NOT_FOUND', 'الإشعار غير موجود');
    await prisma.notification.update({ where: { id: notification.id }, data: { readAt: new Date() } });
    return ok({ read: true });
  } catch (error) {
    return handleError(error);
  }
}
