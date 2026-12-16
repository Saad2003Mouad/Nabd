import { prisma } from '@nabd/db';
import { requirePlatformAdmin } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({ action: z.enum(['QUEUE', 'CANCEL']) });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requirePlatformAdmin(request);
    if (admin.platformRole !== 'SUPER_ADMIN') return fail(403, 'PERMISSION_DENIED', 'إدارة الحملات تتطلب صلاحية مالك المنصة');
    const { id } = await params;
    const { action } = schema.parse(await readJson(request));
    const campaign = await prisma.notificationCampaign.findUnique({ where: { id } });
    if (!campaign) return fail(404, 'NOT_FOUND', 'حملة الإشعار غير موجودة');
    if (action === 'QUEUE' && !['DRAFT', 'FAILED'].includes(campaign.status)) return fail(409, 'INVALID_STATE', 'لا يمكن إرسال الحملة في حالتها الحالية');
    if (action === 'CANCEL' && !['DRAFT', 'QUEUED', 'SENDING'].includes(campaign.status)) return fail(409, 'INVALID_STATE', 'لا يمكن إيقاف الحملة في حالتها الحالية');

    const updated = await prisma.notificationCampaign.update({
      where: { id },
      data: action === 'QUEUE'
        ? { status: 'QUEUED', startedAt: campaign.startedAt ?? new Date(), completedAt: null }
        : { status: 'CANCELLED', completedAt: new Date() },
      select: { id: true, status: true, createdCount: true, recipientCount: true },
    });
    await writeAudit({
      actorUserId: admin.id,
      action: `notification_campaign.${action.toLowerCase()}`,
      entity: 'NotificationCampaign',
      entityId: id,
      metadata: { status: updated.status },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });
    return ok({ campaign: updated });
  } catch (error) {
    return handleError(error);
  }
}
