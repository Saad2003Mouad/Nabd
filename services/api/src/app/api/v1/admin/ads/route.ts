import { prisma, type Prisma } from '@nabd/db';
import { requirePlatformPermission } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const createSchema = z
  .object({
    name: z.string().trim().min(3).max(120),
    organizationId: z.string().trim().min(1).max(120).nullable().optional(),
    doctorProfileId: z.string().trim().min(1).max(120).nullable().optional(),
    budget: z.number().min(0).max(10_000_000).nullable().optional(),
    startsAt: z.string().datetime().optional(),
    endsAt: z.string().datetime().optional(),
    city: z.string().trim().max(80).nullable().optional(),
    title: z.string().trim().min(3).max(120),
    body: z.string().trim().max(500).nullable().optional(),
    ctaUrl: z.string().trim().max(500).nullable().optional(),
  })
  .refine((input) => !(input.organizationId && input.doctorProfileId), {
    message: 'اختر جهة معلنة واحدة فقط: مؤسسة أو طبيبًا',
  });

export async function GET(request: Request) {
  try {
    await requirePlatformPermission(request, 'ads:manage');
    const campaigns = await prisma.adCampaign.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        organization: { select: { id: true, name: true } },
        doctorProfile: { select: { id: true, user: { select: { name: true } } } },
        creatives: { orderBy: { createdAt: 'asc' }, take: 1 },
        _count: { select: { impressions: true, clicks: true } },
      },
    });
    return ok({ items: campaigns });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requirePlatformPermission(request, 'ads:manage');
    const input = createSchema.parse(await readJson(request));

    if (input.organizationId) {
      const organization = await prisma.organization.findUnique({
        where: { id: input.organizationId },
        select: { id: true },
      });
      if (!organization) return fail(404, 'ORGANIZATION_NOT_FOUND', 'المؤسسة المعلنة غير موجودة');
    }
    if (input.doctorProfileId) {
      const doctor = await prisma.doctorProfile.findUnique({
        where: { id: input.doctorProfileId },
        select: { id: true },
      });
      if (!doctor) return fail(404, 'DOCTOR_NOT_FOUND', 'ملف الطبيب المعلن غير موجود');
    }

    const startsAt = input.startsAt ? new Date(input.startsAt) : null;
    const endsAt = input.endsAt ? new Date(input.endsAt) : null;
    if (startsAt && endsAt && endsAt <= startsAt) {
      return fail(422, 'INVALID_DATES', 'تاريخ الانتهاء يجب أن يكون بعد البداية');
    }

    const targeting: Prisma.InputJsonValue = input.city?.trim() ? { city: input.city.trim() } : {};

    const campaign = await prisma.adCampaign.create({
      data: {
        name: input.name,
        status: 'PENDING_REVIEW',
        organizationId: input.organizationId || null,
        doctorProfileId: input.doctorProfileId || null,
        budget: input.budget ?? null,
        spent: 0,
        startsAt,
        endsAt,
        targeting,
        creatives: {
          create: {
            title: input.title,
            body: input.body || null,
            ctaUrl: input.ctaUrl || '/doctors',
          },
        },
      },
      include: {
        organization: { select: { id: true, name: true } },
        doctorProfile: { select: { id: true, user: { select: { name: true } } } },
        creatives: true,
        _count: { select: { impressions: true, clicks: true } },
      },
    });

    await writeAudit({
      organizationId: campaign.organizationId,
      actorUserId: admin.id,
      action: 'ad_campaign.created',
      entity: 'AdCampaign',
      entityId: campaign.id,
      metadata: {
        name: campaign.name,
        status: campaign.status,
        organizationId: campaign.organizationId,
        doctorProfileId: campaign.doctorProfileId,
        budget: input.budget ?? null,
        startsAt: startsAt?.toISOString() ?? null,
        endsAt: endsAt?.toISOString() ?? null,
        city: input.city ?? null,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ campaign }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
