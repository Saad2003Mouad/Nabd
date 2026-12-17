import { affiliationActionSchema } from '@nabd/contracts';
import { requireSession } from '@nabd/auth';
import { applyAffiliationAction, writeAudit } from '@nabd/core';
import { bookingErrorResponse } from '@/lib/booking-errors';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'هذا الحساب ليس حساب طبيب');
    const { id } = await params;
    const input = affiliationActionSchema.parse(await readJson(request));

    if (!['ACCEPT', 'DECLINE', 'WITHDRAW', 'END'].includes(input.action)) {
      return fail(403, 'ACTION_NOT_ALLOWED', 'هذا الإجراء متاح لإدارة المؤسسة فقط');
    }

    try {
      const updated = await applyAffiliationAction({
        affiliationId: id,
        actor: { kind: 'DOCTOR', userId: user.id, doctorProfileId: user.doctorProfileId },
        action: input.action,
        note: input.note,
      });

      await writeAudit({
        organizationId: updated.organizationId,
        actorUserId: user.id,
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
