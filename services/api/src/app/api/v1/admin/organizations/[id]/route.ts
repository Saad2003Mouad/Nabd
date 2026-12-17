import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requirePlatformAdmin } from '@nabd/auth';
import { promoteEligibleAffiliations, writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({
  action: z.enum(['APPROVE', 'REJECT', 'SUSPEND', 'REACTIVATE']),
  note: z.string().trim().max(1000).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requirePlatformAdmin(request);
    if (!['SUPER_ADMIN', 'COMPLIANCE'].includes(admin.platformRole ?? '')) {
      return fail(403, 'PERMISSION_DENIED', 'مراجعة الاعتماد تتطلب صلاحية الامتثال');
    }
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const organization = await prisma.organization.findUnique({
      where: { id },
      select: { id: true, name: true, status: true, slug: true },
    });
    if (!organization) return fail(404, 'NOT_FOUND', 'المؤسسة غير موجودة');
    if (input.action === 'REJECT' && !input.note) {
      return fail(422, 'NOTE_REQUIRED', 'سبب الرفض مطلوب');
    }

    const status = input.action === 'APPROVE'
      ? 'APPROVED'
      : input.action === 'REJECT'
        ? 'REJECTED'
        : input.action === 'SUSPEND'
          ? 'SUSPENDED'
          : 'APPROVED';

    const updated = await prisma.$transaction(async (tx) => {
      if (input.action === 'APPROVE') {
        await tx.verificationDocument.updateMany({
          where: { organizationId: organization.id, status: 'PENDING' },
          data: { status: 'VERIFIED', reviewedById: admin.id, reviewedAt: new Date(), notes: input.note },
        });
      }
      if (input.action === 'REJECT') {
        await tx.verificationDocument.updateMany({
          where: { organizationId: organization.id, status: 'PENDING' },
          data: { status: 'REJECTED', reviewedById: admin.id, reviewedAt: new Date(), notes: input.note },
        });
      }
      const updatedOrganization = await tx.organization.update({
        where: { id: organization.id },
        data: {
          status,
          verificationNote: input.note ?? null,
          ...(input.action === 'APPROVE' || input.action === 'REACTIVATE'
            ? { approvedAt: new Date() }
            : {}),
        },
      });
      if (input.action === 'APPROVE' || input.action === 'REACTIVATE') {
        await promoteEligibleAffiliations(tx, { organizationId: organization.id });
      }
      return updatedOrganization;
    });

    const members = await prisma.membership.findMany({
      where: { organizationId: organization.id, status: 'ACTIVE' },
      select: { userId: true },
    });
    if (members.length) {
      await prisma.notification.createMany({
        data: members.map((member) => ({
          userId: member.userId,
          organizationId: organization.id,
          type: 'ORGANIZATION_VERIFICATION',
          title: input.action === 'APPROVE'
            ? 'تم اعتماد المؤسسة'
            : input.action === 'REJECT'
              ? 'تم رفض طلب الاعتماد'
              : input.action === 'SUSPEND'
                ? 'تم إيقاف المؤسسة'
                : 'تمت إعادة تفعيل المؤسسة',
          body: input.note || organization.name,
          data: { href: '/org/verification' },
        })),
      });
    }

    await writeAudit({
      organizationId: organization.id,
      actorUserId: admin.id,
      action: `organization.${input.action.toLowerCase()}`,
      entity: 'Organization',
      entityId: organization.id,
      metadata: { from: organization.status, to: status, note: input.note ?? null, slug: organization.slug },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ id: updated.id, status: updated.status });
  } catch (error) {
    return handleError(error);
  }
}
