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

const createSchema = z.object({
  slug: z.string().trim().min(2).max(180).regex(/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u),
  locale: z.enum(['ar', 'en']),
  title: z.string().trim().min(3).max(180),
  summary: z.string().trim().min(10).max(500),
  body: z.string().trim().min(40).max(40000),
  category: z.string().trim().min(2).max(80),
  coverImageUrl: imageUrlSchema.nullish(),
  coverImageAlt: z.string().trim().max(240).nullish(),
  readMinutes: z.number().int().min(1).max(120).nullish(),
  keyPoints: z.array(z.string().trim().min(2).max(300)).max(12).nullish(),
  seekCare: z.array(z.string().trim().min(2).max(300)).max(12).nullish(),
  sourceReferences: z.array(sourceSchema).min(1).max(30),
});

export async function POST(request: Request) {
  try {
    const admin = await requirePlatformPermission(request, 'articles:manage');
    const input = createSchema.parse(await readJson(request));
    const article = await prisma.healthArticle.create({
      data: {
        slug: input.slug,
        locale: input.locale,
        title: input.title,
        summary: input.summary,
        body: input.body,
        category: input.category,
        coverImageUrl: input.coverImageUrl?.trim() || null,
        coverImageAlt: input.coverImageAlt?.trim() || null,
        readMinutes: input.readMinutes ?? null,
        keyPoints: input.keyPoints?.length ? input.keyPoints : undefined,
        seekCare: input.seekCare?.length ? input.seekCare : undefined,
        sourceReferences: input.sourceReferences,
        status: 'DRAFT',
        authorId: admin.id,
      },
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
