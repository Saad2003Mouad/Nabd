import { prisma } from '@nabd/db';
import { z } from 'zod';
import { writeAudit } from '@nabd/core';
import { clientIp, enforceRateLimit, fail, handleError, ok, readJson } from '@/lib/http';
import { requireActiveUser } from '@/lib/storage/authorization';
import { readFormString, readMultipartForm, validateFormFile } from '@/lib/storage/multipart';
import { assertSupabaseStorageEnabled, discardManagedFile, stageManagedFile } from '@/lib/storage/service';

const messageSchema = z.object({ body: z.string().trim().min(1).max(4000) });

const fileSelect = {
  select: { id: true, fileName: true, mimeType: true, sizeBytes: true },
} as const;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireActiveUser(request);
    const { id } = await params;

    const participant = await prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId: id, userId: user.id } },
      select: { id: true, conversation: { select: { organizationId: true } } },
    });
    if (!participant) return fail(403, 'NOT_A_PARTICIPANT', 'لا تملك صلاحية المشاركة في هذه المحادثة');

    const contentType = request.headers.get('content-type') ?? '';
    let body = '';
    let file: { fileName: string; mimeType: string; sizeBytes: number; bytes: Uint8Array } | null = null;

    if (contentType.includes('multipart/form-data')) {
      const { form, file: uploaded } = await readMultipartForm(request, 3_500_000);
      body = readFormString(form, 'body').trim();
      if (uploaded) {
        const detected = validateFormFile(uploaded, 'message-attachment');
        file = {
          fileName: uploaded.fileName,
          mimeType: detected.mimeType,
          sizeBytes: uploaded.bytes.byteLength,
          bytes: uploaded.bytes,
        };
      }
    } else {
      const input = messageSchema.parse(await readJson(request));
      body = input.body;
    }

    if (!body && !file) return fail(422, 'EMPTY_MESSAGE', 'أدخل نصًا أو أرفق ملفًا');
    if (body.length > 4000) return fail(422, 'MESSAGE_TOO_LONG', 'النص أطول من الحد المسموح');
    if (file) {
      await enforceRateLimit({ key: `message-attachment:${user.id}`, limit: 30, windowMs: 60 * 60_000 });
      assertSupabaseStorageEnabled();
    }

    const staged = file
      ? await stageManagedFile({
          bytes: file.bytes,
          fileName: file.fileName,
          mimeType: file.mimeType,
          bucket: 'patient-documents',
          uploaderId: user.id,
          ownerType: 'MESSAGE_ATTACHMENT',
          organizationId: participant.conversation.organizationId,
          isPublic: false,
        })
      : null;

    let message;
    try {
      message = await prisma.$transaction(async (tx) => {
        const created = await tx.message.create({
          data: {
            conversationId: id,
            senderId: user.id,
            body: body || (file ? file.fileName : ''),
            ...(file && staged
              ? {
                  files: {
                    create: {
                      fileObjectId: staged.id,
                      fileName: file.fileName,
                      mimeType: file.mimeType,
                      sizeBytes: file.sizeBytes,
                    },
                  },
                }
              : {}),
          },
          include: {
            sender: { select: { id: true, name: true } },
            files: fileSelect,
          },
        });
        if (staged) {
          const attachment = created.files[0];
          if (!attachment) throw new Error('ATTACHMENT_METADATA_MISSING');
          await tx.fileObject.update({
            where: { id: staged.id },
            data: { status: 'READY', ownerId: attachment.id },
          });
        }
        await tx.conversation.update({ where: { id }, data: { updatedAt: new Date() } });
        return created;
      });
    } catch (error) {
      if (staged) await discardManagedFile(staged.id);
      throw error;
    }

    const storedFile = message.files[0];
    if (storedFile) {
      await writeAudit({
        organizationId: participant.conversation.organizationId,
        actorUserId: user.id,
        action: 'message.attachment_uploaded',
        entity: 'MessageAttachment',
        entityId: storedFile.id,
        metadata: {
          conversationId: id,
          mimeType: storedFile.mimeType,
          sizeBytes: storedFile.sizeBytes,
        },
        ip: clientIp(request),
        userAgent: request.headers.get('user-agent'),
      });
    }

    return ok(message, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
