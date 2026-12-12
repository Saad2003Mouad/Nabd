import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok } from '@/lib/http';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذا الحساب ليس حساب مريض');
    const { id } = await params;

    const consent = await prisma.patientConsent.findFirst({
      where: { id, patientProfileId: user.patientProfileId, status: 'ACTIVE' },
      select: { id: true, scope: true, granteeOrganizationId: true },
    });
    if (!consent) return fail(404, 'NOT_FOUND', 'الموافقة النشطة غير موجودة');

    await prisma.$transaction([
      prisma.patientConsent.update({
        where: { id: consent.id },
        data: { status: 'REVOKED', revokedAt: new Date() },
      }),
      prisma.consentEvent.create({
        data: { consentId: consent.id, action: 'revoked', actorId: user.id },
      }),
    ]);

    await writeAudit({
      organizationId: consent.granteeOrganizationId,
      actorUserId: user.id,
      action: 'consent.revoked',
      entity: 'PatientConsent',
      entityId: consent.id,
      metadata: { scope: consent.scope },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ revoked: true });
  } catch (error) {
    return handleError(error);
  }
}
