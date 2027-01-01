import { prisma } from '@nabd/db';
import { requirePlatformPermission } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  title: z.string().trim().min(3).max(140),
  body: z.string().trim().min(5).max(1000),
  audience: z.enum(['ALL_ACTIVE', 'PATIENTS', 'DOCTORS']),
});

export async function POST(request: Request) {
  try {
    const admin = await requirePlatformPermission(request, 'notifications:manage');
    const input = schema.parse(await readJson(request));
    const campaign = await prisma.notificationCampaign.create({
      data: { ...input, channels: ['IN_APP'], status: 'DRAFT', createdById: admin.id },
      select: { id: true, title: true, body: true, audience: true, channels: true, status: true, createdAt: true },
    });
    await writeAudit({
      actorUserId: admin.id,
      action: 'notification_campaign.created',
      entity: 'NotificationCampaign',
      entityId: campaign.id,
      metadata: { audience: input.audience, channel: 'IN_APP' },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });
    return ok({ campaign }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
