import { randomBytes } from 'node:crypto';
import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, enforceRateLimit, fail, handleError, ok, readJson } from '@/lib/http';
import { decryptMfaSecret, encodeBase32, encryptMfaSecret, verifyTotpCode } from '@/lib/totp';

const postSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('ENROLL'), label: z.string().trim().max(80).optional() }),
  z.object({ action: z.literal('VERIFY'), factorId: z.string().min(1), code: z.string().trim().length(6) }),
  z.object({ action: z.literal('REVOKE'), factorId: z.string().min(1) }),
]);

export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    const factors = await prisma.userMfaFactor.findMany({
      where: { userId: user.id, status: { not: 'REVOKED' } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, type: true, label: true, status: true, verifiedAt: true, lastUsedAt: true, createdAt: true },
    });
    return ok({
      enrolled: factors.some((f) => f.status === 'ACTIVE'),
      factors,
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSession(request);
    await enforceRateLimit({ key: `mfa:${user.id}`, limit: 15, windowMs: 15 * 60_000, failPolicy: 'closed' });
    const input = postSchema.parse(await readJson(request));
    const ip = clientIp(request);

    if (input.action === 'ENROLL') {
      const secretBase32 = encodeBase32(randomBytes(20));
      let secretEncrypted: string;
      try {
        secretEncrypted = encryptMfaSecret(secretBase32);
      } catch {
        return fail(503, 'MFA_NOT_CONFIGURED', 'مفتاح التشفير الخاص بالتحقق متعدد العوامل غير مهيأ على الخادم');
      }
      const factor = await prisma.userMfaFactor.create({
        data: {
          userId: user.id,
          type: 'TOTP',
          label: input.label || 'Authenticator App',
          secretEncrypted,
          status: 'PENDING',
        },
        select: { id: true, type: true, label: true, status: true, createdAt: true },
      });
      await writeAudit({
        actorUserId: user.id,
        action: 'auth.mfa_enrolled',
        entity: 'UserMfaFactor',
        entityId: factor.id,
        metadata: { type: factor.type },
        ip,
        userAgent: request.headers.get('user-agent'),
        mandatory: true,
      });
      const otpauthUrl = `otpauth://totp/NABD:${encodeURIComponent(user.email)}?secret=${secretBase32}&issuer=NABD`;
      return ok({ factor, secretBase32, otpauthUrl }, { status: 201 });
    }

    const factor = await prisma.userMfaFactor.findFirst({
      where: { id: input.factorId, userId: user.id },
    });
    if (!factor) return fail(404, 'MFA_FACTOR_NOT_FOUND', 'وسيلة التحقق غير موجودة');

    if (input.action === 'REVOKE') {
      const updated = await prisma.userMfaFactor.update({
        where: { id: factor.id },
        data: { status: 'REVOKED', revokedAt: new Date() },
        select: { id: true, status: true, revokedAt: true },
      });
      await writeAudit({
        actorUserId: user.id,
        action: 'auth.mfa_revoked',
        entity: 'UserMfaFactor',
        entityId: factor.id,
        ip,
        userAgent: request.headers.get('user-agent'),
        mandatory: true,
      });
      return ok({ factor: updated });
    }

    const secret = decryptMfaSecret(factor.secretEncrypted);
    if (!verifyTotpCode(secret, input.code)) {
      return fail(422, 'INVALID_MFA_CODE', 'رمز التحقق المؤقت غير صحيح أو منتهي الصلاحية');
    }

    const now = new Date();
    const updated = await prisma.userMfaFactor.update({
      where: { id: factor.id },
      data: {
        status: 'ACTIVE',
        verifiedAt: factor.verifiedAt ?? now,
        lastUsedAt: now,
      },
      select: { id: true, type: true, label: true, status: true, verifiedAt: true, lastUsedAt: true },
    });
    await writeAudit({
      actorUserId: user.id,
      action: 'auth.mfa_verified',
      entity: 'UserMfaFactor',
      entityId: factor.id,
      ip,
      userAgent: request.headers.get('user-agent'),
      mandatory: true,
    });
    return ok({ factor: updated, verified: true });
  } catch (error) {
    return handleError(error);
  }
}
