import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  name: z.string().trim().min(3).max(120),
  budget: z.number().min(0).max(10_000_000),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().max(500).optional(),
  city: z.string().trim().max(80).optional(),
});

export async function POST(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'ads:write');
    const input = schema.parse(await readJson(request));

    if (new Date(input.endsAt) <= new Date(input.startsAt)) {
      return fail(422, 'INVALID_DATES', 'تاريخ الانتهاء يجب أن يكون بعد البداية');
    }

    const campaign = await prisma.adCampaign.create({
      data: {
        organizationId: tenant.organizationId,
        name: input.name,
        status: 'PENDING_REVIEW',
        budget: input.budget,
        spent: 0,
        startsAt: new Date(input.startsAt),
        endsAt: new Date(input.endsAt),
        targeting: input.city ? { city: input.city } : {},
        creatives: {
          create: {
            title: input.title,
            body: input.body,
            ctaUrl: '/doctors',
          },
        },
      },
      include: { creatives: true, _count: { select: { impressions: true, clicks: true } } },
    });

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action: 'ad_campaign.submitted',
      entity: 'AdCampaign',
      entityId: campaign.id,
      metadata: { name: campaign.name, budget: input.budget, status: 'PENDING_REVIEW' },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(campaign, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
