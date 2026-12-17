import { prisma } from '@nabd/db';
import { z } from 'zod';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';
import { requireActiveUser } from '@/lib/storage/authorization';

const createConsentSchema = z.object({
  organizationId: z.string().min(1),
  sourceOrganizationId: z.string().min(1).optional(),
  scope: z.enum(['ENCOUNTERS', 'PRESCRIPTIONS', 'LABS', 'IMAGING', 'DOCUMENTS', 'ALLERGIES', 'FULL_RECORD']),
  purpose: z.string().trim().max(300).optional(),
  expiresInDays: z.number().int().min(1).max(365).default(30),
});

export async function GET(request: Request) {
  try {
    const user = await requireActiveUser(request);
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
    const user = await requireActiveUser(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذا الحساب ليس حساب مريض');
    const input = createConsentSchema.parse(await readJson(request));

    if (!input.sourceOrganizationId && input.scope !== 'DOCUMENTS') {
      return fail(422, 'SOURCE_ORGANIZATION_REQUIRED', 'حدد المؤسسة التي تريد مشاركة سجلها');
    }
    if (input.organizationId === input.sourceOrganizationId) return fail(400, 'SAME_ORGANIZATION', 'اختر مؤسسة مستقبلة مختلفة عن مصدر السجل');

    const organization = await prisma.organization.findFirst({ where: { id: input.organizationId, status: 'APPROVED' }, select: { id: true } });
    if (!organization) return fail(404, 'ORGANIZATION_NOT_FOUND', 'المؤسسة غير متوفرة');
    if (input.sourceOrganizationId) {
      const sourceFile = await prisma.organizationPatient.findFirst({
        where: { organizationId: input.sourceOrganizationId, patientProfileId: user.patientProfileId, status: 'ACTIVE' },
        select: { id: true },
      });
      if (!sourceFile) return fail(403, 'SOURCE_FILE_NOT_FOUND', 'لا يوجد ملف نشط لك لدى المؤسسة المانحة');
    }

    const now = new Date();
    const existing = await prisma.patientConsent.findFirst({
      where: {
        patientProfileId: user.patientProfileId,
        granteeOrganizationId: input.organizationId,
        grantorOrganizationId: input.sourceOrganizationId ?? null,
        scope: input.scope,
        OR: [
          { status: 'PENDING' },
          { status: 'ACTIVE', OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
        ],
      },
      select: { id: true },
    });
    if (existing) return fail(409, 'CONSENT_EXISTS', 'توجد موافقة نشطة بالفعل لهذه المؤسسة والنطاق');

    const consent = await prisma.patientConsent.create({
      data: {
        patientProfileId: user.patientProfileId,
        granteeOrganizationId: input.organizationId,
        grantorOrganizationId: input.sourceOrganizationId ?? null,
        scope: input.scope,
        status: 'ACTIVE',
        purpose: input.purpose,
        grantedAt: now,
        expiresAt: new Date(now.getTime() + input.expiresInDays * 24 * 60 * 60_000),
        createdById: user.id,
        events: { create: { action: 'granted', actorId: user.id, metadata: { scope: input.scope, sourceOrganizationId: input.sourceOrganizationId ?? null, expiresInDays: input.expiresInDays } } },
      },
      include: { granteeOrganization: { select: { name: true } }, grantorOrganization: { select: { name: true } } },
    });

    try {
      const clinicalMembers = await prisma.membership.findMany({
        where: {
          organizationId: input.organizationId,
          status: 'ACTIVE',
          roles: { some: { role: { permissions: { some: { permission: { key: 'clinical:read' } } } } } },
        },
        select: { userId: true },
      });
      if (clinicalMembers.length) await prisma.notification.createMany({
        data: clinicalMembers.map(({ userId }) => ({
          userId,
          organizationId: input.organizationId,
          type: 'CONSENT_GRANTED',
          title: 'موافقة مشاركة سجل صحي · Patient record consent',
          body: 'وافق المريض على مشاركة بيانات محددة لمدة مؤقتة · A patient approved time-limited access to selected records.',
          data: { consentId: consent.id },
        })),
      });
    } catch (notificationError) {
      console.error('[consent] notification delivery failed', notificationError);
    }

    await writeAudit({
      organizationId: input.organizationId,
      actorUserId: user.id,
      action: 'consent.granted',
      entity: 'PatientConsent',
      entityId: consent.id,
      metadata: { scope: input.scope, sourceOrganizationId: input.sourceOrganizationId ?? null, expiresAt: consent.expiresAt?.toISOString() },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(consent, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
