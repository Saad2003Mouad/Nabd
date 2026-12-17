import { prisma } from '@nabd/db';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok } from '@/lib/http';
import { runAiChat } from '@/lib/ai/orchestrator';
import { assertStoredFileReadAccess, requireActiveUser } from '@/lib/storage/authorization';
import { readManagedFileBytes } from '@/lib/storage/service';

const TEXT_TYPES = new Set([
  'text/plain',
  'text/csv',
  'text/markdown',
  'text/xml',
  'application/json',
  'application/xml',
]);

/**
 * Produces a draft reading aid for a text-based attachment. Images and PDFs are
 * stored and shared but are not auto-interpreted because the configured model
 * is text-only. The output is never signed and never replaces clinician review.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireActiveUser(request);
    if (!user.doctorProfileId) {
      return fail(403, 'DOCTOR_ONLY', 'تحليل المرفقات متاح للطبيب فقط');
    }
    const { id } = await params;

    const attachment = await prisma.messageAttachment.findUnique({
      where: { id },
      select: {
        fileName: true,
        mimeType: true,
        fileObjectId: true,
        message: {
          select: {
            conversationId: true,
            conversation: { select: { organizationId: true } },
          },
        },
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

    if (!TEXT_TYPES.has(attachment.mimeType)) {
      return fail(
        422,
        'ANALYSIS_FORMAT_UNSUPPORTED',
        attachment.mimeType === 'application/pdf'
          ? 'تحليل PDF تلقائيًا غير متاح في هذه النسخة لأن مزود الذكاء الاصطناعي نصي فقط. يمكنك تنزيل الملف ومراجعته سريريًا.'
          : 'التحليل التلقائي متاح للملفات النصية فقط. الصور وPDF تُحفظ وتُشارك للمراجعة البشرية.',
      );
    }

    let bytes: Uint8Array;
    if (attachment.fileObjectId) {
      const stored = await prisma.fileObject.findUnique({ where: { id: attachment.fileObjectId } });
      if (stored?.status === 'READY') {
        await assertStoredFileReadAccess(user, stored);
        bytes = await readManagedFileBytes(stored);
      } else {
        const legacy = await prisma.messageAttachment.findUnique({ where: { id }, select: { data: true } });
        if (!legacy?.data) return fail(404, 'NOT_FOUND', 'الملف غير موجود');
        bytes = new Uint8Array(legacy.data);
      }
    } else {
      const legacy = await prisma.messageAttachment.findUnique({ where: { id }, select: { data: true } });
      if (!legacy?.data) return fail(404, 'NOT_FOUND', 'الملف غير موجود');
      bytes = new Uint8Array(legacy.data);
    }

    const text = new TextDecoder('utf-8', { fatal: false })
      .decode(bytes.slice(0, 24_000))
      .trim();
    if (text.length < 20) {
      return fail(422, 'NO_TEXT', 'لا يحتوي الملف على نص كافٍ للتحليل');
    }

    const locale = user.locale === 'en' ? 'en' : 'ar';
    const prompt = locale === 'ar'
      ? `هذا نص مستخرج من ملف أرفقه فريق الرعاية (${attachment.fileName}). لخّص المحتوى بدقة، واستخرج القيم المخبرية أو المعلومات السريرية المهمة، واذكر المعلومات الناقصة أو غير الواضحة، وأشِر إلى الحاجة لمراجعة الطبيب. لا تشخّص ولا تصف دواءً.\n\n---\n${text}`
      : `This text was extracted from a file shared by the care team (${attachment.fileName}). Summarize it accurately, extract important laboratory values or clinical information, note missing or unclear information, and state that clinician review is required. Do not diagnose or prescribe.\n\n---\n${text}`;

    const result = await runAiChat({
      user,
      requestedSurface: 'doctor',
      locale,
      message: prompt,
    });

    await writeAudit({
      organizationId: attachment.message.conversation.organizationId,
      actorUserId: user.id,
      action: 'message_attachment.analyzed',
      entity: 'MessageAttachment',
      entityId: id,
      metadata: { fileName: attachment.fileName, mode: result.mode, model: result.model },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({
      analysis: result.answer,
      mode: result.mode,
      model: result.model,
      disclaimer: result.disclaimer,
      fileName: attachment.fileName,
    });
  } catch (error) {
    return handleError(error);
  }
}
