import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { handleError, ok } from '@/lib/http';

export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    const [items, unread] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: { organization: { select: { name: true, slug: true } } },
      }),
      prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    ]);
    return ok({ items, unread });
  } catch (error) {
    return handleError(error);
  }
}
