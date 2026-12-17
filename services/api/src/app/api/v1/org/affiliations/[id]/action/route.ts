import { prisma } from '@nabd/db';
import { affiliationActionSchema } from '@nabd/contracts';
import { getTenantContext } from '@nabd/auth';
import { applyAffiliationAction, writeAudit } from '@nabd/core';
import { bookingErrorResponse } from '@/lib/booking-errors';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const tenant = await getTenantContext(request, 'org:write');
    const { id } = await params;
    const input = affiliationActionSchema.parse(await readJson(request));

    if (!['APPROVE', 'REJECT', 'SUSPEND', 'REACTIVATE', 'END'].includes(input.action)) {
      return fail(403, 'ACTION_NOT_ALLOWED', 'هذا الإجراء متاح للطبيب فقط');
    }

    const existing = await prisma.doctorOrganization.findFirst({
      where: { id, organizationId: tenant.organizationId },
      select: { id: true },
    });
    if (!existing) return fail(404, 'NOT_FOUND', 'طلب الارتباط غير موجود');

    try {
      const updated = await applyAffiliationAction({
        affiliationId: id,
        actor: { kind: 'ORG', userId: tenant.user.id, organizationId: tenant.organizationId },
        action: input.action,
        note: input.note,
      });

      await writeAudit({
        organizationId: tenant.organizationId,
        actorUserId: tenant.user.id,
        action: `affiliation.${input.action.toLowerCase()}`,
        entity: 'DoctorOrganization',
        entityId: updated.id,
        metadata: { status: updated.status, branchId: updated.branchId },
        ip: clientIp(request),
        userAgent: request.headers.get('user-agent'),
      });

      return ok(updated);
    } catch (error) {
      const mapped = bookingErrorResponse(error);
      if (mapped) return mapped;
      throw error;
    }
  } catch (error) {
    return handleError(error);
  }
}
