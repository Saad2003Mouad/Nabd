import { prisma } from '@nabd/db';
import { requirePlatformPermission } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

export const runtime = 'nodejs';

const sourceSchema = z.object({
  title: z.string().trim().min(2).max(180),
  url: z.string().url().max(2048).refine((value) => /^https?:\/\//i.test(value), 'المصدر يجب أن يستخدم رابط HTTP أو HTTPS'),
});

const imageUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(
    (value) => /^https?:\/\//i.test(value) || value.startsWith('/'),
    'رابط الصورة يجب أن يكون مسارًا داخليًا أو رابط HTTP/HTTPS',
  );

const schema = z.object({
  title: z.string().trim().min(3).max(180).optional(),
  summary: z.string().trim().min(10).max(500).optional(),
  body: z.string().trim().min(40).max(40000).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  coverImageUrl: imageUrlSchema.nullish(),
  coverImageAlt: z.string().trim().max(240).nullish(),
  readMinutes: z.number().int().min(1).max(120).nullish(),
  keyPoints: z.array(z.string().trim().min(2).max(300)).max(12).nullish(),
  seekCare: z.array(z.string().trim().min(2).max(300)).max(12).nullish(),
  sourceReferences: z.array(sourceSchema).min(1).max(30).optional(),
  status: z.enum(['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED']).optional(),
});

const CONTENT_FIELDS = [
  'title',
  'summary',
  'body',
  'category',
  'coverImageUrl',
  'coverImageAlt',
  'readMinutes',
  'keyPoints',
  'seekCare',
  'sourceReferences',
] as const;

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requirePlatformPermission(request, 'articles:manage');
    const { id } = await params;
    const input = schema.parse(await readJson(request));
    const current = await prisma.healthArticle.findUnique({ where: { id } });
    if (!current) return fail(404, 'NOT_FOUND', 'المقال غير موجود');
    if (input.status === 'PUBLISHED' && current.status !== 'IN_REVIEW') {
      return fail(409, 'REVIEW_REQUIRED', 'يجب إرسال المقال للمراجعة قبل نشره');
    }
    const sources = input.sourceReferences ?? (Array.isArray(current.sourceReferences) ? current.sourceReferences : []);
    if (input.status === 'PUBLISHED' && sources.length === 0) {
      return fail(422, 'SOURCES_REQUIRED', 'أضف مرجعًا موثوقًا واحدًا على الأقل قبل النشر');
    }
    const now = new Date();
    const contentChanged = CONTENT_FIELDS.some((key) => key in input);
    const sendPublishedEditForReview = current.status === 'PUBLISHED' && contentChanged && !input.status;

    const data: Parameters<typeof prisma.healthArticle.update>[0]['data'] = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.summary !== undefined) data.summary = input.summary;
    if (input.body !== undefined) data.body = input.body;
    if (input.category !== undefined) data.category = input.category;
    if ('coverImageUrl' in input) data.coverImageUrl = input.coverImageUrl?.trim() || null;
    if ('coverImageAlt' in input) data.coverImageAlt = input.coverImageAlt?.trim() || null;
    if ('readMinutes' in input) data.readMinutes = input.readMinutes ?? null;
    if ('keyPoints' in input) data.keyPoints = input.keyPoints?.length ? input.keyPoints : [];
    if ('seekCare' in input) data.seekCare = input.seekCare?.length ? input.seekCare : [];
    if (input.sourceReferences !== undefined) data.sourceReferences = input.sourceReferences;
    if (input.status !== undefined) data.status = input.status;
    if (sendPublishedEditForReview) {
      data.status = 'IN_REVIEW';
      data.reviewerId = null;
      data.reviewedAt = null;
      data.publishedAt = null;
    }
    if (input.status === 'PUBLISHED') {
      data.reviewerId = admin.id;
      data.reviewedAt = now;
      data.publishedAt = current.publishedAt ?? now;
    }
    if (input.status === 'DRAFT' || input.status === 'IN_REVIEW') {
      if (input.status === 'DRAFT') {
        data.reviewerId = null;
        data.reviewedAt = null;
      }
    }

    const article = await prisma.healthArticle.update({
      where: { id },
      data,
      select: { id: true, slug: true, title: true, status: true },
    });
    await writeAudit({
      actorUserId: admin.id,
      action: input.status ? `health_article.${input.status.toLowerCase()}` : 'health_article.updated',
      entity: 'HealthArticle',
      entityId: article.id,
      metadata: { slug: article.slug, from: current.status, to: article.status },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });
    return ok({ article });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requirePlatformPermission(request, 'articles:manage');
    const { id } = await params;
    const current = await prisma.healthArticle.findUnique({ where: { id }, select: { id: true, slug: true, status: true } });
    if (!current) return fail(404, 'NOT_FOUND', 'المقال غير موجود');
    if (current.status === 'PUBLISHED' || current.status === 'IN_REVIEW') {
      return fail(409, 'ARCHIVE_FIRST', 'لا يمكن حذف مقال منشور أو قيد المراجعة؛ أرشفه أولًا.');
    }
    await prisma.healthArticle.delete({ where: { id } });
    await writeAudit({
      actorUserId: admin.id,
      action: 'health_article.deleted',
      entity: 'HealthArticle',
      entityId: current.id,
      metadata: { slug: current.slug, status: current.status },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });
    return ok({ deleted: true });
  } catch (error) {
    return handleError(error);
  }
}
