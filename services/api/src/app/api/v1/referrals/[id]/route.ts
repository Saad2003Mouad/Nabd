import { prisma } from '@nabd/db';
import { getTenantContext, requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const patientActionSchema = z.object({ action: z.enum(['APPROVE', 'DECLINE', 'WITHDRAW']) });
const organizationActionSchema = z.object({
  action: z.enum(['ACCEPT', 'DECLINE', 'COMPLETE']),
  responseNote: z.string().trim().max(2000).optional(),
});

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (process.env.NABD_FEATURE_REFERRALS !== 'true') return fail(503, 'FEATURE_DISABLED', 'الإحالات الطبية غير مفعّلة حاليًا');
    const user = await requireSession(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'إلغاء الإحالة متاح للطبيب المُحيل فقط');
    const { id } = await params;

    const outcome = await prisma.$transaction(async (tx) => {
      const referral = await tx.medicalReferral.findFirst({
        where: { id, sourceDoctorProfileId: user.doctorProfileId!, status: 'AWAITING_PATIENT' },
        select: {
          id: true, sourceOrganizationId: true,
          patientProfile: { select: { userId: true, user: { select: { locale: true } } } },
        },
      });
      if (!referral) return { error: 'NOT_FOUND_OR_CLOSED' as const };
      const changed = await tx.medicalReferral.updateMany({
        where: { id, sourceDoctorProfileId: user.doctorProfileId!, status: 'AWAITING_PATIENT' },
        data: { status: 'CANCELLED', respondedAt: new Date() },
      });
      if (!changed.count) return { error: 'NOT_FOUND_OR_CLOSED' as const };
      await tx.medicalReferralEvent.create({ data: { referralId: id, actorId: user.id, action: 'cancelled', metadata: { from: 'AWAITING_PATIENT', to: 'CANCELLED' } } });
      await tx.notification.create({
        data: {
          userId: referral.patientProfile.userId,
          organizationId: referral.sourceOrganizationId,
          type: 'REFERRAL_CANCELLED',
          title: referral.patientProfile.user.locale === 'en' ? 'Referral request cancelled' : 'أُلغي طلب الإحالة',
          body: referral.patientProfile.user.locale === 'en' ? 'The referring doctor cancelled the request before sharing.' : 'ألغى الطبيب طلب الإحالة قبل مشاركة المعلومات.',
          data: { href: '/patient/referrals', referralId: id },
        },
      });
      return { sourceOrganizationId: referral.sourceOrganizationId };
    });
    if ('error' in outcome) return fail(409, 'REFERRAL_NOT_CANCELLABLE', 'الإحالة غير موجودة أو لم تعد بانتظار موافقة المريض');
    await writeAudit({
      organizationId: outcome.sourceOrganizationId,
      actorUserId: user.id,
      action: 'medical_referral.cancelled',
      entity: 'MedicalReferral',
      entityId: id,
      metadata: { status: 'CANCELLED' },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });
    return ok({ id, status: 'CANCELLED' });
  } catch (error) { return handleError(error); }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (process.env.NABD_FEATURE_REFERRALS !== 'true') return fail(503, 'FEATURE_DISABLED', 'الإحالات الطبية غير مفعّلة حاليًا');
    const user = await requireSession(request);
    const { id } = await params;
    const input = patientActionSchema.parse(await readJson(request));
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'إدارة موافقة الإحالة متاحة للمريض فقط');

    const outcome = await prisma.$transaction(async (tx) => {
      const referral = await tx.medicalReferral.findFirst({
        where: { id, patientProfileId: user.patientProfileId! },
        select: {
          id: true, status: true, destinationOrganizationId: true,
          sourceOrganizationId: true, sourceDoctor: { select: { userId: true, user: { select: { locale: true } } } },
        },
      });
      if (!referral) return { error: 'NOT_FOUND' as const };

      const nextStatus = input.action === 'APPROVE' ? 'SENT' : input.action === 'DECLINE' ? 'DECLINED' : 'WITHDRAWN';
      const allowed = input.action === 'APPROVE' || input.action === 'DECLINE'
        ? referral.status === 'AWAITING_PATIENT'
        : referral.status === 'SENT' || referral.status === 'ACCEPTED' || referral.status === 'COMPLETED';
      if (!allowed) return { error: 'INVALID_STATE' as const };

      const changed = await tx.medicalReferral.updateMany({
        where: { id, patientProfileId: user.patientProfileId!, status: referral.status },
        data: {
          status: nextStatus,
          ...(input.action === 'APPROVE' ? { patientApprovedAt: new Date() } : {}),
          ...(input.action === 'WITHDRAW' ? { respondedAt: new Date() } : {}),
        },
      });
      if (!changed.count) return { error: 'INVALID_STATE' as const };

      await tx.medicalReferralEvent.create({
        data: { referralId: id, actorId: user.id, action: input.action.toLowerCase(), metadata: { from: referral.status, to: nextStatus } },
      });

      if (input.action === 'APPROVE') {
        const recipients = await tx.membership.findMany({
          where: {
            organizationId: referral.destinationOrganizationId,
            status: 'ACTIVE',
            roles: { some: { role: { permissions: { some: { permission: { key: 'clinical:read' } } } } } },
          },
          select: { userId: true, user: { select: { locale: true } } },
        });
        if (recipients.length) await tx.notification.createMany({
          data: recipients.map(({ userId, user: recipient }) => ({
            userId,
            organizationId: referral.destinationOrganizationId,
            type: 'REFERRAL_REVIEW',
            title: recipient.locale === 'en' ? 'Referral awaiting review' : 'إحالة طبية بانتظار المراجعة',
            body: recipient.locale === 'en' ? 'A new referral is ready for review after patient approval.' : 'وصلت إحالة جديدة بعد موافقة المريض.',
            data: { href: '/org/referrals', referralId: id },
          })),
        });
      } else if (input.action === 'DECLINE') {
        await tx.notification.create({
          data: {
            userId: referral.sourceDoctor.userId,
            organizationId: referral.sourceOrganizationId,
            type: 'REFERRAL_DECLINED',
            title: referral.sourceDoctor.user.locale === 'en' ? 'Referral was not approved' : 'لم تتم الموافقة على الإحالة',
            body: referral.sourceDoctor.user.locale === 'en' ? 'Review the referral status in the patient chart.' : 'راجع حالة الإحالة من ملف المريض.',
            data: { href: `/doctor/patients/${user.patientProfileId}`, referralId: id },
          },
        });
      } else {
        const recipients = await tx.membership.findMany({
          where: {
            organizationId: referral.destinationOrganizationId,
            status: 'ACTIVE',
            roles: { some: { role: { permissions: { some: { permission: { key: 'clinical:read' } } } } } },
          },
          select: { userId: true, user: { select: { locale: true } } },
        });
        if (recipients.length) await tx.notification.createMany({
          data: recipients.map(({ userId, user: recipient }) => ({
            userId,
            organizationId: referral.destinationOrganizationId,
            type: 'REFERRAL_WITHDRAWN',
            title: recipient.locale === 'en' ? 'Referral consent withdrawn' : 'سُحبت موافقة الإحالة',
            body: recipient.locale === 'en' ? 'The patient stopped sharing this referral.' : 'أوقف المريض مشاركة هذه الإحالة.',
            data: { href: '/org/referrals', referralId: id },
          })),
        });
      }
      return { status: nextStatus, sourceOrganizationId: referral.sourceOrganizationId };
    });

    if ('error' in outcome) {
      if (outcome.error === 'NOT_FOUND') return fail(404, 'NOT_FOUND', 'الإحالة غير موجودة');
      return fail(409, 'INVALID_REFERRAL_STATE', 'تغيرت حالة الإحالة أو لم يعد هذا الإجراء متاحًا');
    }

    await writeAudit({
      organizationId: outcome.sourceOrganizationId,
      actorUserId: user.id,
      action: `medical_referral.${input.action.toLowerCase()}`,
      entity: 'MedicalReferral',
      entityId: id,
      metadata: { status: outcome.status },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });
    return ok({ id, status: outcome.status });
  } catch (error) { return handleError(error); }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (process.env.NABD_FEATURE_REFERRALS !== 'true') return fail(503, 'FEATURE_DISABLED', 'الإحالات الطبية غير مفعّلة حاليًا');
    const tenant = await getTenantContext(request, 'clinical:write');
    const { id } = await params;
    const input = organizationActionSchema.parse(await readJson(request));

    const outcome = await prisma.$transaction(async (tx) => {
      const referral = await tx.medicalReferral.findFirst({
        where: { id, destinationOrganizationId: tenant.organizationId, patientApprovedAt: { not: null } },
        select: {
          id: true, status: true, patientProfile: { select: { userId: true, user: { select: { locale: true } } } },
          sourceDoctor: { select: { userId: true, user: { select: { locale: true } } } }, sourceOrganizationId: true,
        },
      });
      if (!referral) return { error: 'NOT_FOUND' as const };

      const allowed = input.action === 'COMPLETE' ? referral.status === 'ACCEPTED' : referral.status === 'SENT';
      if (!allowed) return { error: 'INVALID_STATE' as const };
      const nextStatus = input.action === 'ACCEPT' ? 'ACCEPTED' : input.action === 'DECLINE' ? 'DECLINED' : 'COMPLETED';
      const changed = await tx.medicalReferral.updateMany({
        where: { id, destinationOrganizationId: tenant.organizationId, status: referral.status, patientApprovedAt: { not: null } },
        data: { status: nextStatus, respondedAt: new Date(), responseNote: input.responseNote || null },
      });
      if (!changed.count) return { error: 'INVALID_STATE' as const };

      await tx.medicalReferralEvent.create({
        data: { referralId: id, actorId: tenant.user.id, action: input.action.toLowerCase(), metadata: { from: referral.status, to: nextStatus } },
      });
      await tx.notification.createMany({
        data: [
          { userId: referral.patientProfile.userId, locale: referral.patientProfile.user.locale },
          { userId: referral.sourceDoctor.userId, locale: referral.sourceDoctor.user.locale },
        ].map(({ userId, locale }) => ({
          userId,
          organizationId: referral.sourceOrganizationId,
          type: `REFERRAL_${input.action}`,
          title: locale === 'en'
            ? input.action === 'ACCEPT' ? 'Referral accepted' : input.action === 'DECLINE' ? 'Referral could not be accepted' : 'Referral completed'
            : input.action === 'ACCEPT' ? 'قُبلت الإحالة الطبية' : input.action === 'DECLINE' ? 'تعذر قبول الإحالة الطبية' : 'اكتملت الإحالة الطبية',
          body: locale === 'en'
            ? input.action === 'ACCEPT' ? 'The receiving organization accepted the referral.' : input.action === 'DECLINE' ? 'The receiving organization updated the referral.' : 'The receiving organization completed the referral.'
            : input.action === 'ACCEPT' ? 'قبلت المؤسسة المستقبلة متابعة الإحالة.' : input.action === 'DECLINE' ? 'حدّثت المؤسسة المستقبلة حالة الإحالة.' : 'سجلت المؤسسة المستقبلة اكتمال متابعة الإحالة.',
          data: { href: '/patient/referrals', referralId: id },
        })),
      });
      return { status: nextStatus, sourceOrganizationId: referral.sourceOrganizationId };
    });

    if ('error' in outcome) {
      if (outcome.error === 'NOT_FOUND') return fail(404, 'NOT_FOUND', 'الإحالة غير موجودة أو لا تملك صلاحية الوصول إليها');
      return fail(409, 'INVALID_REFERRAL_STATE', 'تغيرت حالة الإحالة أو لم يعد هذا الإجراء متاحًا');
    }

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action: `medical_referral.${input.action.toLowerCase()}`,
      entity: 'MedicalReferral',
      entityId: id,
      metadata: { status: outcome.status },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });
    return ok({ id, status: outcome.status });
  } catch (error) { return handleError(error); }
}
