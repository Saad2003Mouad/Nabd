import { prisma } from '@nabd/db';
import { requirePlatformAdmin } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const sourceSchema = z.object({ title: z.string().trim().min(2).max(180), url: z.string().url().max(2048).refine((value) => /^https?:\/\//i.test(value), 'المصدر يجب أن يستخدم رابط HTTP أو HTTPS') });
const schema = z.object({
  title: z.string().trim().min(3).max(180).optional(),
  summary: z.string().trim().min(10).max(500).optional(),
  body: z.string().trim().min(40).max(40000).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  sourceReferences: z.array(sourceSchema).min(1).max(30).optional(),
  status: z.enum(['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED']).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requirePlatformAdmin(request);
    if (admin.platformRole !== 'SUPER_ADMIN') return fail(403, 'PERMISSION_DENIED', 'إدارة المقالات تتطلب صلاحية مالك المنصة');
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
    const contentChanged = ['title', 'summary', 'body', 'category', 'sourceReferences'].some((key) => key in input);
    const sendPublishedEditForReview = current.status === 'PUBLISHED' && contentChanged && !input.status;
    const article = await prisma.healthArticle.update({
      where: { id },
      data: {
        ...input,
        ...(sendPublishedEditForReview ? { status: 'IN_REVIEW', reviewerId: null, reviewedAt: null, publishedAt: null } : {}),
        ...(input.status === 'PUBLISHED' ? { reviewerId: admin.id, reviewedAt: now, publishedAt: current.publishedAt ?? now } : {}),
      },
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
