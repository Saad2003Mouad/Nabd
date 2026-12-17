import { prisma } from '@nabd/db';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok } from '@/lib/http';
import { assertStoredFileDeleteAccess, assertStoredFileReadAccess, requireActiveUser } from '@/lib/storage/authorization';
import { removeManagedFile, streamManagedFile } from '@/lib/storage/service';

const INLINE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

/**
 * Streams a private clinical attachment only to a participant of the message
 * conversation. The bytes are never public and responses are marked no-store.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireActiveUser(request);
    const { id } = await params;

    const attachment = await prisma.messageAttachment.findUnique({
      where: { id },
      select: {
        fileName: true,
        mimeType: true,
        sizeBytes: true,
        fileObjectId: true,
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

    let body: Response['body'] = null;
    let usedStorage = false;
    if (attachment.fileObjectId) {
      const stored = await prisma.fileObject.findUnique({ where: { id: attachment.fileObjectId } });
      if (stored?.status === 'READY') {
        await assertStoredFileReadAccess(user, stored);
        const upstream = await streamManagedFile(stored);
        body = upstream.body;
        usedStorage = true;
      }
    }
    if (!usedStorage) {
      const legacy = await prisma.messageAttachment.findUnique({ where: { id }, select: { data: true } });
      if (!legacy?.data) return fail(404, 'NOT_FOUND', 'الملف غير موجود');
      const copy = new Uint8Array(legacy.data.byteLength);
      copy.set(legacy.data);
      body = new Blob([copy.buffer]).stream();
    }
    if (!body) return fail(502, 'FILE_STREAM_UNAVAILABLE', 'تعذر قراءة الملف. حاول لاحقًا.');

    const inline = INLINE_TYPES.has(attachment.mimeType);
    const encodedName = encodeURIComponent(attachment.fileName);

    await writeAudit({
      actorUserId: user.id,
      action: 'message.attachment_downloaded',
      entity: 'MessageAttachment',
      entityId: id,
      metadata: { mimeType: attachment.mimeType, sizeBytes: attachment.sizeBytes },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return new Response(body, {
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

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireActiveUser(request);
    const { id } = await params;
    const attachment = await prisma.messageAttachment.findUnique({
      where: { id },
      select: {
        id: true,
        fileObjectId: true,
        message: { select: { senderId: true, conversationId: true, conversation: { select: { organizationId: true } } } },
      },
    });
    if (!attachment) return fail(404, 'NOT_FOUND', 'المرفق غير موجود');

    if (attachment.fileObjectId) {
      const file = await prisma.fileObject.findUnique({ where: { id: attachment.fileObjectId } });
      if (!file) return fail(404, 'NOT_FOUND', 'الملف غير موجود');
      await assertStoredFileDeleteAccess(user, file);
      if (file.status !== 'DELETED') await removeManagedFile(file);
    } else {
      if (attachment.message.senderId !== user.id) return fail(403, 'FILE_PERMISSION_DENIED', 'يمكن لمرسل الرسالة حذف المرفق فقط');
      const participant = await prisma.conversationParticipant.findUnique({
        where: { conversationId_userId: { conversationId: attachment.message.conversationId, userId: user.id } },
        select: { id: true },
      });
      if (!participant) return fail(403, 'NOT_A_PARTICIPANT', 'لا تملك صلاحية حذف هذا المرفق');
    }

    await prisma.messageAttachment.delete({ where: { id } });
    await writeAudit({
      organizationId: attachment.message.conversation.organizationId,
      actorUserId: user.id,
      action: 'message.attachment_deleted',
      entity: 'MessageAttachment',
      entityId: id,
      metadata: { storageBacked: Boolean(attachment.fileObjectId) },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });
    return ok({ deleted: true });
  } catch (error) {
    return handleError(error);
  }
}
