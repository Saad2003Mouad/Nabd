import { prisma } from '@nabd/db';
import { hashPassword } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, enforceRateLimit, fail, handleError, ok, readJson } from '@/lib/http';
import { hashInviteToken } from '@/lib/rbac-admin';

const schema = z.object({
  token: z.string().trim().min(16).max(200),
  password: z.string().min(8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل').max(128),
});

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);
    await enforceRateLimit({ key: `staff-invite:ip:${ip ?? 'unknown'}`, limit: 20, windowMs: 15 * 60_000, failPolicy: 'closed' });
    const input = schema.parse(await readJson(request));
    const tokenHash = hashInviteToken(input.token);
    await enforceRateLimit({ key: `staff-invite:token:${tokenHash.slice(0, 16)}`, limit: 10, windowMs: 15 * 60_000, failPolicy: 'closed' });

    const membership = await prisma.membership.findUnique({
      where: { inviteTokenHash: tokenHash },
      include: {
        user: { select: { id: true, email: true, name: true, status: true, emailVerifiedAt: true } },
        organization: { select: { name: true, slug: true } },
      },
    });

    const now = new Date();
    if (
      !membership ||
      membership.status !== 'INVITED' ||
      !membership.inviteExpiresAt ||
      membership.inviteExpiresAt.getTime() <= now.getTime()
    ) {
      return fail(410, 'INVITE_INVALID_OR_EXPIRED', 'رابط الدعوة غير صالح أو منتهي الصلاحية. اطلب من مالك المؤسسة إعادة إصدار رابط جديد.');
    }
    if (membership.user.status === 'SUSPENDED' || membership.user.status === 'DISABLED') {
      return fail(409, 'ACCOUNT_INACTIVE', 'الحساب موقوف أو معطل ولا يمكن قبول الدعوة');
    }

    const passwordHash = await hashPassword(input.password);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: membership.user.id },
        data: {
          passwordHash,
          status: 'ACTIVE',
          emailVerifiedAt: membership.user.emailVerifiedAt ?? now,
        },
      }),
      prisma.membership.update({
        where: { id: membership.id },
        data: {
          status: 'ACTIVE',
          joinedAt: now,
          inviteTokenHash: null,
          inviteExpiresAt: null,
        },
      }),
    ]);

    await writeAudit({
      organizationId: membership.organizationId,
      actorUserId: membership.user.id,
      action: 'staff.invite_accepted',
      entity: 'Membership',
      entityId: membership.id,
      metadata: {
        userId: membership.user.id,
        organizationSlug: membership.organization.slug,
      },
      ip,
      userAgent: request.headers.get('user-agent'),
    });

    return ok({
      email: membership.user.email,
      name: membership.user.name,
      organizationName: membership.organization.name,
    });
  } catch (error) {
    return handleError(error);
  }
}
