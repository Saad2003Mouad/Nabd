import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';
import { canReviewEmergencyAccess, loadEmergencyProfile } from '@/lib/emergency';

const reviewSchema = z.object({
  reviewNote: z.string().trim().max(1_000).optional(),
});

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    const access = await prisma.emergencyAccess.findUnique({
      where: { id },
      select: {
        id: true,
        organizationId: true,
        organizationPatientId: true,
        actorUserId: true,
        actorRole: true,
        reason: true,
        scope: true,
        status: true,
        createdAt: true,
        expiresAt: true,
      },
    });
    if (!access) return fail(404, 'NOT_FOUND', 'سجل الوصول غير موجود');
    if (access.actorUserId !== user.id) {
      return fail(403, 'NOT_GRANT_OWNER', 'هذا الوصول الطارئ مرتبط بحساب آخر');
    }
    if (access.status !== 'ACTIVE' || access.expiresAt.getTime() <= Date.now()) {
      return fail(410, 'GRANT_EXPIRED', 'انتهت صلاحية الوصول الطارئ. اطلب وصولًا جديدًا بسبب جديد.');
    }

    const profile = await loadEmergencyProfile(access.organizationPatientId);
    if (!profile) return fail(404, 'NOT_FOUND', 'ملف المريض غير موجود');

    await writeAudit({
      organizationId: access.organizationId,
      actorUserId: user.id,
      action: 'emergency.access.viewed',
      entity: 'EmergencyAccess',
      entityId: access.id,
      metadata: { reason: access.reason, scope: access.scope },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ access, profile });
  } catch (error) {
    return handleError(error);
  }
}

/**
 * Governance review. Access content is not returned; the reviewer confirms
 * that the stated emergency reason was appropriate.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    const input = reviewSchema.parse(await readJson(request));

    const access = await prisma.emergencyAccess.findUnique({
      where: { id },
      select: {
        id: true,
        organizationId: true,
        actorUserId: true,
        status: true,
        reason: true,
        organizationPatient: {
          select: { fileNumber: true, patientProfile: { select: { user: { select: { name: true } } } } },
        },
      },
    });
    if (!access) return fail(404, 'NOT_FOUND', 'سجل الوصول غير موجود');
    if (!canReviewEmergencyAccess(user, access.organizationId)) {
      return fail(403, 'NOT_A_REVIEWER', 'مراجعة الوصول الطارئ متاحة لمدير المؤسسة فقط');
    }
    if (access.actorUserId === user.id) {
      return fail(409, 'SELF_REVIEW', 'لا يمكنك مراجعة وصول طارئ سجّلته بنفسك');
    }
    if (access.status === 'REVIEWED') {
      return fail(409, 'ALREADY_REVIEWED', 'تمت مراجعة هذا الوصول مسبقًا');
    }

    const reviewedAt = new Date();
    await prisma.emergencyAccess.update({
      where: { id },
      data: {
        status: 'REVIEWED',
        reviewedAt,
        reviewedById: user.id,
        reviewNote: input.reviewNote || null,
      },
    });

    await writeAudit({
      organizationId: access.organizationId,
      actorUserId: user.id,
      action: 'emergency.access.reviewed',
      entity: 'EmergencyAccess',
      entityId: access.id,
      metadata: {
        actorUserId: access.actorUserId,
        reason: access.reason,
        reviewNote: input.reviewNote || null,
        reviewedAt: reviewedAt.toISOString(),
        fileNumber: access.organizationPatient.fileNumber,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ reviewedAt });
  } catch (error) {
    return handleError(error);
  }
}
