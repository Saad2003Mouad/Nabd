import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  status: z.enum(['ACTIVE', 'PAUSED']),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const tenant = await getTenantContext(request, 'ads:write');
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const campaign = await prisma.adCampaign.findFirst({
      where: { id, organizationId: tenant.organizationId },
      select: { id: true, name: true, status: true },
    });
    if (!campaign) return fail(404, 'NOT_FOUND', 'الحملة غير موجودة');
    if (campaign.status === 'PENDING_REVIEW' || campaign.status === 'REJECTED') {
      return fail(409, 'NOT_APPROVED', 'لا يمكن تشغيل حملة لم تُعتمد بعد');
    }
    if (campaign.status === 'ENDED') {
      return fail(409, 'CAMPAIGN_ENDED', 'انتهت الحملة ولا يمكن إعادة تشغيلها');
    }

    const updated = await prisma.adCampaign.update({
      where: { id: campaign.id },
      data: { status: input.status },
    });

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action: input.status === 'ACTIVE' ? 'ad_campaign.resumed' : 'ad_campaign.paused',
      entity: 'AdCampaign',
      entityId: campaign.id,
      metadata: { name: campaign.name, from: campaign.status, to: input.status },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
