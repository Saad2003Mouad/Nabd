import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { fail, handleError } from '@/lib/http';

const INLINE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

/**
 * Streams a private clinical attachment only to a participant of the message
 * conversation. The bytes are never public and responses are marked no-store.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;

    const attachment = await prisma.messageAttachment.findUnique({
      where: { id },
      select: {
        fileName: true,
        mimeType: true,
        sizeBytes: true,
        data: true,
        message: { select: { conversationId: true } },
      },
    });
    if (!attachment) return fail(404, 'NOT_FOUND', 'المرفق غير موجود');

    const participant = await prisma.conversationParticipant.findUnique({
      where: {
        conversationId_userId: {
          conversationId: attachment.message.conversationId,
          userId: user.id,
        },
      },
      select: { id: true },
    });
    if (!participant) return fail(403, 'NOT_A_PARTICIPANT', 'لا تملك صلاحية الوصول لهذا المرفق');

    const inline = INLINE_TYPES.has(attachment.mimeType);
    const encodedName = encodeURIComponent(attachment.fileName);
    const bytes = new Uint8Array(attachment.data);

    return new Response(bytes, {
      headers: {
        'content-type': attachment.mimeType,
        'content-length': String(attachment.sizeBytes),
        'content-disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodedName}`,
        'cache-control': 'private, no-store',
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
