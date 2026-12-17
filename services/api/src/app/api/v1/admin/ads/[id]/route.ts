import { prisma, type Prisma } from '@nabd/db';
import { z } from 'zod';
import { requirePlatformAdmin } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const editableSchema = z.object({
  name: z.string().trim().min(3).max(120).optional(),
  budget: z.number().min(0).max(10_000_000).nullable().optional(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  city: z.string().trim().max(80).nullable().optional(),
  title: z.string().trim().min(3).max(120).optional(),
  body: z.string().trim().max(500).nullable().optional(),
});

const schema = editableSchema
  .extend({
    status: z.enum(['ACTIVE', 'PAUSED', 'REJECTED', 'ENDED']).optional(),
    note: z.string().trim().max(1000).optional(),
  })
  .refine((input) => Object.keys(input).some((key) => key !== 'note'), {
    message: 'لا توجد تغييرات مطلوبة',
  });

function targetingWithCity(targeting: unknown, city: string | null | undefined) {
  if (city === undefined) return undefined;
  const base =
    targeting && typeof targeting === 'object' && !Array.isArray(targeting)
      ? { ...(targeting as Record<string, unknown>) }
      : {};
  if (city === null || city.trim() === '') delete base.city;
  else base.city = city.trim();
  return base as Prisma.InputJsonValue;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requirePlatformAdmin(request);
    if (admin.platformRole !== 'SUPER_ADMIN') {
      return fail(403, 'PERMISSION_DENIED', 'إدارة الإعلانات تتطلب صلاحية مشرف المنصة');
    }
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const campaign = await prisma.adCampaign.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        status: true,
        organizationId: true,
        budget: true,
        startsAt: true,
        endsAt: true,
        targeting: true,
        spent: true,
        creatives: {
          select: { id: true, title: true, body: true },
          orderBy: { createdAt: 'asc' },
          take: 1,
        },
      },
    });
    if (!campaign) return fail(404, 'NOT_FOUND', 'الحملة غير موجودة');
    if (input.status === 'REJECTED' && !input.note) {
      return fail(422, 'NOTE_REQUIRED', 'سبب الرفض مطلوب');
    }

    const creative = campaign.creatives[0];
    const effectiveTitle = input.title ?? creative?.title ?? '';
    if (input.status === 'ACTIVE' && !effectiveTitle.trim()) {
      return fail(422, 'CREATIVE_REQUIRED', 'لا يمكن اعتماد حملة بلا محتوى إعلاني');
    }

    const startsAt = input.startsAt ? new Date(input.startsAt) : campaign.startsAt;
    const endsAt = input.endsAt ? new Date(input.endsAt) : campaign.endsAt;
    if (startsAt && endsAt && endsAt <= startsAt) {
      return fail(422, 'INVALID_DATES', 'تاريخ الانتهاء يجب أن يكون بعد البداية');
    }

    const contentChanged = ['name', 'budget', 'startsAt', 'endsAt', 'city', 'title', 'body'].some(
      (key) => key in input,
    );

    const updated = await prisma.$transaction(async (tx) => {
      const targeting = targetingWithCity(campaign.targeting, input.city);
      const saved = await tx.adCampaign.update({
        where: { id: campaign.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.budget !== undefined ? { budget: input.budget } : {}),
          ...(startsAt ? { startsAt } : {}),
          ...(endsAt ? { endsAt } : {}),
          ...(targeting !== undefined ? { targeting } : {}),
          ...(input.status ? { status: input.status } : {}),
        },
      });

      if (input.title !== undefined || input.body !== undefined) {
        if (creative) {
          await tx.adCreative.update({
            where: { id: creative.id },
            data: {
              ...(input.title !== undefined ? { title: input.title } : {}),
              ...(input.body !== undefined ? { body: input.body } : {}),
            },
          });
        } else if (input.title) {
          await tx.adCreative.create({
            data: {
              campaignId: campaign.id,
              title: input.title,
              body: input.body ?? null,
              ctaUrl: '/doctors',
            },
          });
        }
      }

      return saved;
    });

    await writeAudit({
      organizationId: campaign.organizationId,
      actorUserId: admin.id,
      action: input.status
        ? `ad_campaign.${input.status.toLowerCase()}`
        : 'ad_campaign.updated',
      entity: 'AdCampaign',
      entityId: campaign.id,
      metadata: {
        name: updated.name,
        from: campaign.status,
        to: updated.status,
        contentChanged,
        note: input.note ?? null,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requirePlatformAdmin(request);
    if (admin.platformRole !== 'SUPER_ADMIN') {
      return fail(403, 'PERMISSION_DENIED', 'حذف الإعلانات يتطلب صلاحية مشرف المنصة');
    }
    const { id } = await params;

    const campaign = await prisma.adCampaign.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        status: true,
        organizationId: true,
        spent: true,
        _count: { select: { impressions: true, clicks: true } },
      },
    });
    if (!campaign) return fail(404, 'NOT_FOUND', 'الحملة غير موجودة');
    if (!['DRAFT', 'REJECTED'].includes(campaign.status)) {
      return fail(409, 'CANNOT_DELETE', 'لا يمكن حذف حملة قيد المراجعة أو نشطة. أوقفها أو أنهِها بدلًا من ذلك.');
    }
    if (
      Number(campaign.spent) !== 0 ||
      campaign._count.impressions > 0 ||
      campaign._count.clicks > 0
    ) {
      return fail(409, 'CAMPAIGN_HAS_ACTIVITY', 'لا يمكن حذف حملة لديها إنفاق أو ظهور أو نقرات مسجلة.');
    }

    await prisma.adCampaign.delete({ where: { id: campaign.id } });

    await writeAudit({
      organizationId: campaign.organizationId,
      actorUserId: admin.id,
      action: 'ad_campaign.deleted',
      entity: 'AdCampaign',
      entityId: campaign.id,
      metadata: {
        name: campaign.name,
        status: campaign.status,
        impressions: campaign._count.impressions,
        clicks: campaign._count.clicks,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ deleted: true, id: campaign.id });
  } catch (error) {
    return handleError(error);
  }
}
