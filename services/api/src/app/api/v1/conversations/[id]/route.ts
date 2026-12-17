import { prisma } from '@nabd/db';
import { fail, handleError, ok } from '@/lib/http';
import { requireActiveUser } from '@/lib/storage/authorization';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireActiveUser(request);
    const { id } = await params;
    const participant = await prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId: id, userId: user.id } },
      select: { id: true, lastReadAt: true },
    });
    if (!participant) return fail(403, 'NOT_A_PARTICIPANT', 'لا تملك صلاحية الوصول لهذه المحادثة');

    const conversation = await prisma.conversation.findUnique({
      where: { id },
      select: {
        id: true,
        subject: true,
        updatedAt: true,
        organization: { select: { id: true, name: true, timezone: true } },
        organizationPatient: {
          select: {
            id: true,
            fileNumber: true,
            patientProfile: { select: { user: { select: { id: true, name: true } } } },
          },
        },
        participants: {
          select: {
            userId: true,
            role: true,
            lastReadAt: true,
            user: { select: { id: true, name: true } },
          },
        },
        messages: {
          orderBy: { createdAt: 'asc' },
          take: 200,
          select: {
            id: true,
            senderId: true,
            body: true,
            readAt: true,
            createdAt: true,
            sender: { select: { id: true, name: true } },
            files: {
              where: { OR: [{ data: { not: null } }, { fileObject: { is: { status: 'READY' } } }] },
              select: { id: true, fileName: true, mimeType: true, sizeBytes: true },
            },
          },
        },
      },
    });
    if (!conversation) return fail(404, 'NOT_FOUND', 'المحادثة غير موجودة');

    return ok({ conversation, lastReadAt: participant.lastReadAt });
  } catch (error) {
    return handleError(error);
  }
}
