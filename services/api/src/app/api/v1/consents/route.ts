import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const createConsentSchema = z.object({
  organizationId: z.string().min(1),
  scope: z.enum(['ENCOUNTERS', 'PRESCRIPTIONS', 'LABS', 'IMAGING', 'DOCUMENTS', 'ALLERGIES', 'FULL_RECORD']),
  purpose: z.string().trim().max(300).optional(),
});

export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذا الحساب ليس حساب مريض');
    const consents = await prisma.patientConsent.findMany({
      where: { patientProfileId: user.patientProfileId },
      orderBy: { createdAt: 'desc' },
      include: {
        granteeOrganization: { select: { id: true, name: true, slug: true } },
        grantorOrganization: { select: { id: true, name: true } },
      },
    });
    return ok({ items: consents });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSession(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذا الحساب ليس حساب مريض');
    const input = createConsentSchema.parse(await readJson(request));

    const organization = await prisma.organization.findFirst({
      where: { id: input.organizationId, status: 'APPROVED' },
      select: { id: true },
    });
    if (!organization) return fail(404, 'ORGANIZATION_NOT_FOUND', 'المؤسسة غير متوفرة');

    const existing = await prisma.patientConsent.findFirst({
      where: {
        patientProfileId: user.patientProfileId,
        granteeOrganizationId: input.organizationId,
        scope: input.scope,
        status: { in: ['PENDING', 'ACTIVE'] },
      },
      select: { id: true },
    });
    if (existing) return fail(409, 'CONSENT_EXISTS', 'توجد موافقة نشطة بالفعل لهذه المؤسسة والنطاق');

    const consent = await prisma.patientConsent.create({
      data: {
        patientProfileId: user.patientProfileId,
        granteeOrganizationId: input.organizationId,
        scope: input.scope,
        status: 'ACTIVE',
        purpose: input.purpose,
        grantedAt: new Date(),
        createdById: user.id,
        events: { create: { action: 'granted', actorId: user.id, metadata: { scope: input.scope } } },
      },
      include: { granteeOrganization: { select: { name: true } } },
    });

    await writeAudit({
      organizationId: input.organizationId,
      actorUserId: user.id,
      action: 'consent.granted',
      entity: 'PatientConsent',
      entityId: consent.id,
      metadata: { scope: input.scope },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(consent, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
