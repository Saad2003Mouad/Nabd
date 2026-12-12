import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { handleError, ok } from '@/lib/http';

export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    const conversations = await prisma.conversation.findMany({
      where: { participants: { some: { userId: user.id } } },
      orderBy: { updatedAt: 'desc' },
      take: 50,
      include: {
        organization: { select: { id: true, name: true, slug: true, timezone: true } },
        organizationPatient: {
          select: {
            id: true,
            fileNumber: true,
            patientProfile: { select: { user: { select: { id: true, name: true } } } },
          },
        },
        participants: { include: { user: { select: { id: true, name: true } } } },
        messages: {
          orderBy: { createdAt: 'asc' },
          take: 100,
          include: { sender: { select: { id: true, name: true } } },
        },
      },
    });
    return ok({ items: conversations });
  } catch (error) {
    return handleError(error);
  }
}
