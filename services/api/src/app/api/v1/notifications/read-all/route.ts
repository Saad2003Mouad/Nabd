import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { handleError, ok } from '@/lib/http';

export async function POST(request: Request) {
  try {
    const user = await requireSession(request);
    const result = await prisma.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return ok({ updated: result.count });
  } catch (error) {
    return handleError(error);
  }
}
