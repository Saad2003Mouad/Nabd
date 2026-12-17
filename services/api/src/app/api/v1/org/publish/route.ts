import { prisma } from '@nabd/db';
import { organizationPublishSchema } from '@nabd/contracts';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

export async function PATCH(request: Request) {
  try {
    const tenant = await getTenantContext(request, 'org:write');
    const input = organizationPublishSchema.parse(await readJson(request));

    const organization = await prisma.organization.findUnique({
      where: { id: tenant.organizationId },
      select: {
        id: true,
        name: true,
        status: true,
        isPublished: true,
        branches: { where: { isActive: true }, select: { id: true }, take: 1 },
        services: { where: { isActive: true, isBookable: true }, select: { id: true }, take: 1 },
        doctorOrganizations: {
          where: {
            status: 'ACTIVE',
            authorizedServices: { some: { isActive: true, service: { isActive: true, isBookable: true } } },
          },
          select: { id: true, branchId: true },
          take: 1,
        },
      },
    });
    if (!organization) return fail(404, 'NOT_FOUND', 'المؤسسة غير موجودة');
    if (organization.status !== 'APPROVED') {
      return fail(422, 'ORGANIZATION_NOT_APPROVED', 'لا يمكن نشر المؤسسة قبل اعتمادها من المنصة');
    }

    if (input.isPublished) {
      const ready =
        organization.branches.length > 0 &&
        organization.services.length > 0 &&
        organization.doctorOrganizations.length > 0;
      if (!ready) {
        return fail(
          422,
          'ORGANIZATION_NOT_READY',
          'أكمل الخطوات أولًا: فرع نشط، خدمة قابلة للحجز، وطبيب مرتبط بخدمة مصرح بها قبل النشر.',
        );
      }
      const approvedAvailability = await prisma.doctorAvailability.count({
        where: {
          organizationId: tenant.organizationId,
          isActive: true,
          isApproved: true,
        },
      });
      if (approvedAvailability === 0) {
        return fail(422, 'ORGANIZATION_NOT_READY', 'اعتمد جدول عمل معتمدًا واحدًا على الأقل قبل نشر الصفحة.');
      }
    }

    const updated = await prisma.organization.update({
      where: { id: organization.id },
      data: {
        isPublished: input.isPublished,
        publishedAt: input.isPublished ? new Date() : null,
      },
      select: { id: true, name: true, isPublished: true, publishedAt: true, slug: true },
    });

    await writeAudit({
      organizationId: organization.id,
      actorUserId: tenant.user.id,
      action: input.isPublished ? 'organization.published' : 'organization.unpublished',
      entity: 'Organization',
      entityId: organization.id,
      metadata: { from: organization.isPublished, to: updated.isPublished },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
