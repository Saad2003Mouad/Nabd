import { prisma } from '@nabd/db';
import { requirePlatformAdmin } from '@nabd/auth';
import { fail, handleError, ok } from '@/lib/http';

const BATCH_SIZE = 250;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requirePlatformAdmin(request);
    if (admin.platformRole !== 'SUPER_ADMIN') return fail(403, 'PERMISSION_DENIED', 'معالجة الحملات تتطلب صلاحية مالك المنصة');
    const { id } = await params;
    const result = await prisma.$transaction(async (tx) => {
      const campaign = await tx.notificationCampaign.findUnique({ where: { id } });
      if (!campaign) return { error: 'NOT_FOUND' as const };
      if (!['QUEUED', 'SENDING'].includes(campaign.status)) {
        return { error: campaign.status === 'COMPLETED' ? null : 'INVALID_STATE' as const, campaign, done: campaign.status === 'COMPLETED' };
      }

      const audienceWhere = campaign.audience === 'PATIENTS'
        ? { patientProfile: { isNot: null } }
        : campaign.audience === 'DOCTORS'
          ? { doctorProfile: { isNot: null } }
          : {};
      const recipients = await tx.user.findMany({
        where: {
          status: 'ACTIVE',
          ...audienceWhere,
          ...(campaign.cursorUserId ? { id: { gt: campaign.cursorUserId } } : {}),
          notificationPreferences: { none: { channel: 'IN_APP', enabled: false } },
        },
        orderBy: { id: 'asc' },
        take: BATCH_SIZE,
        select: { id: true },
      });

      if (!recipients.length) {
        const finished = await tx.notificationCampaign.update({
          where: { id },
          data: { status: 'COMPLETED', completedAt: new Date(), createdCount: await tx.notification.count({ where: { campaignId: id } }) },
          select: { id: true, status: true, createdCount: true, recipientCount: true },
        });
        return { campaign: finished, done: true };
      }

      await tx.notification.createMany({
        data: recipients.map(({ id: userId }) => ({
          userId,
          campaignId: id,
          type: 'ADMIN_BROADCAST',
          title: campaign.title,
          body: campaign.body,
          data: { campaignId: id },
        })),
        skipDuplicates: true,
      });
      const insertedCount = await tx.notification.count({ where: { campaignId: id } });
      const done = recipients.length < BATCH_SIZE;
      const updated = await tx.notificationCampaign.update({
        where: { id },
        data: {
          status: done ? 'COMPLETED' : 'SENDING',
          cursorUserId: recipients[recipients.length - 1]!.id,
          recipientCount: { increment: recipients.length },
          createdCount: insertedCount,
          ...(done ? { completedAt: new Date() } : {}),
        },
        select: { id: true, status: true, createdCount: true, recipientCount: true },
      });
      return { campaign: updated, done };
    }, { timeout: 15000 });

    if ('error' in result && result.error) return fail(result.error === 'NOT_FOUND' ? 404 : 409, result.error, 'تعذر معالجة الحملة في حالتها الحالية');
    if (!('campaign' in result)) return fail(500, 'CAMPAIGN_PROCESSING_FAILED', 'تعذرت معالجة الحملة');
    return ok({ campaign: result.campaign, done: result.done });
  } catch (error) {
    return handleError(error);
  }
}
