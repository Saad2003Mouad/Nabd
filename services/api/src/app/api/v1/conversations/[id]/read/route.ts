import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { fail, handleError, ok } from '@/lib/http';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    const participant = await prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId: id, userId: user.id } },
      select: { id: true },
    });
    if (!participant) return fail(403, 'NOT_A_PARTICIPANT', 'لا تملك صلاحية الوصول لهذه المحادثة');

    const now = new Date();
    const result = await prisma.$transaction([
      prisma.message.updateMany({
        where: { conversationId: id, senderId: { not: user.id }, readAt: null },
        data: { readAt: now },
      }),
      prisma.conversationParticipant.update({
        where: { id: participant.id },
        data: { lastReadAt: now },
      }),
    ]);

    return ok({ readAt: now.toISOString(), marked: result[0].count });
  } catch (error) {
    return handleError(error);
  }
}
