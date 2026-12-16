import { prisma } from '@nabd/db';
import { requirePlatformAdmin } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const sourceSchema = z.object({
  title: z.string().trim().min(2).max(180),
  url: z.string().url().max(2048).refine((value) => /^https?:\/\//i.test(value), 'المصدر يجب أن يستخدم رابط HTTP أو HTTPS'),
});

const createSchema = z.object({
  slug: z.string().trim().min(2).max(180).regex(/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u),
  locale: z.enum(['ar', 'en']),
  title: z.string().trim().min(3).max(180),
  summary: z.string().trim().min(10).max(500),
  body: z.string().trim().min(40).max(40000),
  category: z.string().trim().min(2).max(80),
  sourceReferences: z.array(sourceSchema).min(1).max(30),
});

export async function POST(request: Request) {
  try {
    const admin = await requirePlatformAdmin(request);
    if (admin.platformRole !== 'SUPER_ADMIN') return fail(403, 'PERMISSION_DENIED', 'إدارة المقالات تتطلب صلاحية مالك المنصة');
    const input = createSchema.parse(await readJson(request));
    const article = await prisma.healthArticle.create({
      data: { ...input, status: 'DRAFT', authorId: admin.id },
      select: { id: true, slug: true, title: true, status: true },
    });
    await writeAudit({
      actorUserId: admin.id,
      action: 'health_article.created',
      entity: 'HealthArticle',
      entityId: article.id,
      metadata: { slug: article.slug, locale: input.locale },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });
    return ok({ article }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
