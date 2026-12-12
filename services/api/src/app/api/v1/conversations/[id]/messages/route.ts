import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requireSession } from '@nabd/auth';
import { fail, handleError, ok, readJson } from '@/lib/http';

const messageSchema = z.object({ body: z.string().trim().min(1).max(4000) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    const input = messageSchema.parse(await readJson(request));

    const participant = await prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId: id, userId: user.id } },
      select: { id: true },
    });
    if (!participant) return fail(403, 'NOT_A_PARTICIPANT', 'لا تملك صلاحية المشاركة في هذه المحادثة');

    const message = await prisma.message.create({
      data: { conversationId: id, senderId: user.id, body: input.body },
      include: { sender: { select: { id: true, name: true } } },
    });
    await prisma.conversation.update({ where: { id }, data: { updatedAt: new Date() } });

    return ok(message, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
