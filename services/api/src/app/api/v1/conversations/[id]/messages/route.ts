import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const messageSchema = z.object({ body: z.string().trim().min(1).max(4000) });

const MAX_FILE_BYTES = 3.5 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  'application/pdf',
  'application/json',
  'application/xml',
  'text/plain',
  'text/csv',
  'text/markdown',
  'text/xml',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const fileSelect = {
  select: { id: true, fileName: true, mimeType: true, sizeBytes: true },
} as const;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;

    const participant = await prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId: id, userId: user.id } },
      select: { id: true, conversation: { select: { organizationId: true } } },
    });
    if (!participant) return fail(403, 'NOT_A_PARTICIPANT', 'لا تملك صلاحية المشاركة في هذه المحادثة');

    const contentType = request.headers.get('content-type') ?? '';
    let body = '';
    let file: File | null = null;

    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      body = String(form.get('body') ?? '').trim();
      const uploaded = form.get('file');
      if (uploaded instanceof File && uploaded.size > 0) file = uploaded;
    } else {
      const input = messageSchema.parse(await readJson(request));
      body = input.body;
    }

    if (!body && !file) return fail(422, 'EMPTY_MESSAGE', 'أدخل نصًا أو أرفق ملفًا');
    if (body.length > 4000) return fail(422, 'MESSAGE_TOO_LONG', 'النص أطول من الحد المسموح');
    if (file) {
      if (file.size > MAX_FILE_BYTES) {
        return fail(413, 'FILE_TOO_LARGE', 'حجم الملف يتجاوز 3.5 ميجابايت');
      }
      if (!ALLOWED_MIME.has(file.type || 'application/octet-stream')) {
        return fail(415, 'FILE_TYPE_NOT_ALLOWED', 'نوع الملف غير مدعوم للإرفاق');
      }
    }

    const message = await prisma.message.create({
      data: {
        conversationId: id,
        senderId: user.id,
        body: body || (file ? file.name : ''),
        ...(file
          ? {
              files: {
                create: {
                  fileName: file.name.slice(0, 180),
                  mimeType: file.type || 'application/octet-stream',
                  sizeBytes: file.size,
                  data: Buffer.from(await file.arrayBuffer()),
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
    await prisma.conversation.update({ where: { id }, data: { updatedAt: new Date() } });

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
