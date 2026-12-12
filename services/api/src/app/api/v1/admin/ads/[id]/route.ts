import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requirePlatformAdmin } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  status: z.enum(['ACTIVE', 'PAUSED', 'REJECTED', 'ENDED']),
  note: z.string().trim().max(1000).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requirePlatformAdmin(request);
    if (admin.platformRole !== 'SUPER_ADMIN') {
      return fail(403, 'PERMISSION_DENIED', 'مراجعة الإعلانات تتطلب صلاحية مشرف المنصة');
    }
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const campaign = await prisma.adCampaign.findUnique({
      where: { id },
      select: { id: true, name: true, status: true, organizationId: true },
    });
    if (!campaign) return fail(404, 'NOT_FOUND', 'الحملة غير موجودة');
    if (input.status === 'REJECTED' && !input.note) {
      return fail(422, 'NOTE_REQUIRED', 'سبب الرفض مطلوب');
    }

    const updated = await prisma.adCampaign.update({
      where: { id: campaign.id },
      data: { status: input.status },
    });

    await writeAudit({
      organizationId: campaign.organizationId,
      actorUserId: admin.id,
      action: `ad_campaign.${input.status.toLowerCase()}`,
      entity: 'AdCampaign',
      entityId: campaign.id,
      metadata: { name: campaign.name, from: campaign.status, to: input.status, note: input.note ?? null },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
