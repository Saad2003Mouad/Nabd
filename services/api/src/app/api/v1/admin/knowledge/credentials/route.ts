import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requirePlatformAdmin } from '@nabd/auth';
import { evaluateClinicalReviewerCredential, writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const ALLOWED_ROLES = new Set(['SUPER_ADMIN', 'COMPLIANCE']);

const createSchema = z.object({
  userId: z.string().min(1).max(120),
  credentialType: z.enum(['PHYSICIAN', 'PHARMACIST']),
  licenseNumber: z.string().trim().min(3).max(80),
  issuingAuthority: z.string().trim().min(2).max(160),
  countryCode: z.string().trim().min(2).max(4).default('YE'),
  specialty: z.string().trim().max(120).optional(),
  issuedAt: z.string().datetime().optional(),
  expiresAt: z.string().datetime().optional(),
  notes: z.string().trim().max(1000).optional(),
});

const patchSchema = z.object({
  id: z.string().min(1).max(120),
  action: z.enum(['VERIFY', 'REJECT', 'REVOKE', 'EXPIRE']),
  notes: z.string().trim().max(1000).optional(),
});

function denyIfUnauthorized(user: Awaited<ReturnType<typeof requirePlatformAdmin>>) {
  if (!user.platformRole || !ALLOWED_ROLES.has(user.platformRole)) {
    return fail(403, 'PERMISSION_DENIED', 'إدارة اعتمادات المراجعين السريريين تتطلب صلاحية مشرف منصة أو امتثال');
  }
  return null;
}

export async function GET(request: Request) {
  try {
    const admin = await requirePlatformAdmin(request);
    const denied = denyIfUnauthorized(admin);
    if (denied) return denied;

    const [credentials, candidates] = await Promise.all([
      prisma.clinicalReviewerCredential.findMany({
        orderBy: [{ createdAt: 'desc' }],
        take: 100,
        include: {
          user: { select: { id: true, name: true, email: true, platformRole: true, status: true } },
          verifiedBy: { select: { id: true, name: true, email: true } },
        },
      }),
      prisma.user.findMany({
        where: {
          status: 'ACTIVE',
          OR: [
            { platformRole: { in: ['SUPER_ADMIN', 'COMPLIANCE'] } },
            { doctorProfile: { isNot: null } },
          ],
        },
        select: {
          id: true,
          name: true,
          email: true,
          platformRole: true,
          doctorProfile: { select: { id: true, licenseNumber: true, verificationStatus: true } },
        },
        take: 100,
      }),
    ]);

    return ok({
      credentials: credentials.map((row) => ({
        ...row,
        eligibility: evaluateClinicalReviewerCredential(row, { userId: row.userId }),
      })),
      candidates,
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requirePlatformAdmin(request);
    const denied = denyIfUnauthorized(admin);
    if (denied) return denied;

    const input = createSchema.parse(await readJson(request));
    const targetUser = await prisma.user.findUnique({
      where: { id: input.userId },
      select: { id: true, status: true, name: true },
    });
    if (!targetUser) return fail(404, 'USER_NOT_FOUND', 'المستخدم غير موجود');
    if (targetUser.status !== 'ACTIVE') return fail(422, 'USER_INACTIVE', 'يجب أن يكون الحساب نشطًا');

    const credential = await prisma.clinicalReviewerCredential.create({
      data: {
        userId: targetUser.id,
        credentialType: input.credentialType,
        status: 'PENDING',
        licenseNumber: input.licenseNumber,
        issuingAuthority: input.issuingAuthority,
        countryCode: input.countryCode.toUpperCase(),
        specialty: input.specialty || null,
        issuedAt: input.issuedAt ? new Date(input.issuedAt) : null,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        notes: input.notes || null,
      },
      include: {
        user: { select: { id: true, name: true, email: true, platformRole: true } },
      },
    });

    await writeAudit({
      actorUserId: admin.id,
      action: 'clinical.reviewer_credential.created',
      entity: 'ClinicalReviewerCredential',
      entityId: credential.id,
      metadata: {
        targetUserId: targetUser.id,
        credentialType: credential.credentialType,
        countryCode: credential.countryCode,
        status: credential.status,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({ credential }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requirePlatformAdmin(request);
    const denied = denyIfUnauthorized(admin);
    if (denied) return denied;

    const input = patchSchema.parse(await readJson(request));
    const existing = await prisma.clinicalReviewerCredential.findUnique({ where: { id: input.id } });
    if (!existing) return fail(404, 'CREDENTIAL_NOT_FOUND', 'سجل الاعتماد غير موجود');

    // Enforce independent human verification: self-verification is strictly forbidden.
    if (input.action === 'VERIFY' && existing.userId === admin.id) {
      return fail(
        422,
        'SELF_VERIFICATION_FORBIDDEN',
        'لا يمكن للمستخدم التحقق من مؤهله المهني بنفسه؛ يلزم مراجع أو مشرف آخر مستقل.',
      );
    }

    if (input.action === 'VERIFY' && existing.expiresAt && existing.expiresAt.getTime() <= Date.now()) {
      return fail(422, 'CREDENTIAL_EXPIRED', 'تاريخ صلاحية الترخيص منتهٍ ولا يمكن توثيقه');
    }

    const now = new Date();
    const data =
      input.action === 'VERIFY'
        ? {
            status: 'VERIFIED' as const,
            verifiedAt: now,
            verifiedById: admin.id,
            revokedAt: null,
            notes: input.notes ?? existing.notes,
          }
        : input.action === 'REJECT'
          ? {
              status: 'REJECTED' as const,
              verifiedAt: null,
              verifiedById: admin.id,
              notes: input.notes ?? existing.notes,
            }
          : input.action === 'REVOKE'
            ? {
                status: 'REVOKED' as const,
                revokedAt: now,
                notes: input.notes ?? existing.notes,
              }
            : {
                status: 'EXPIRED' as const,
                notes: input.notes ?? existing.notes,
              };

    const updated = await prisma.clinicalReviewerCredential.update({
      where: { id: existing.id },
      data,
      include: {
        user: { select: { id: true, name: true, email: true, platformRole: true } },
        verifiedBy: { select: { id: true, name: true, email: true } },
      },
    });

    await writeAudit({
      actorUserId: admin.id,
      action: `clinical.reviewer_credential.${input.action.toLowerCase()}`,
      entity: 'ClinicalReviewerCredential',
      entityId: updated.id,
      metadata: {
        targetUserId: updated.userId,
        previousStatus: existing.status,
        status: updated.status,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({
      credential: {
        ...updated,
        eligibility: evaluateClinicalReviewerCredential(updated, { userId: updated.userId }),
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
