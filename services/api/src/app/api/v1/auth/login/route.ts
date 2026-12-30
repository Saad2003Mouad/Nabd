import { after } from 'next/server';
import { prisma } from '@nabd/db';
import { loginSchema } from '@nabd/contracts';
import {
  SESSION_COOKIE,
  createSession,
  sessionCookieOptions,
  verifyPassword,
} from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, enforceRateLimit, fail, handleError, ok, readJson } from '@/lib/http';

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);
    await enforceRateLimit({ key: `login:ip:${ip ?? 'unknown'}`, limit: 30, windowMs: 15 * 60_000, failPolicy: 'closed' });
    const input = loginSchema.parse(await readJson(request));
    await enforceRateLimit({ key: `login:email:${input.email}`, limit: 8, windowMs: 15 * 60_000, failPolicy: 'closed' });

    const user = await prisma.user.findUnique({
      where: { email: input.email },
      include: {
        patientProfile: { select: { id: true } },
        doctorProfile: { select: { id: true } },
        memberships: { where: { status: 'ACTIVE' }, select: { organizationId: true } },
      },
    });
    const valid = user ? await verifyPassword(input.password, user.passwordHash) : false;

    if (!user || !valid || user.status !== 'ACTIVE') {
      return fail(401, 'INVALID_CREDENTIALS', 'البريد الإلكتروني أو كلمة المرور غير صحيحة');
    }

    const meta = { ip, userAgent: request.headers.get('user-agent') };
    const session = await createSession(user.id, user.platformRole, meta);

    // Login bookkeeping must not block the redirect. `after` keeps the work
    // inside the function lifetime so the audit entry is still written.
    after(async () => {
      try {
        await Promise.all([
          prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
          writeAudit({
            actorUserId: user.id,
            action: 'auth.login',
            entity: 'User',
            entityId: user.id,
            ip,
            userAgent: meta.userAgent,
          }),
        ]);
      } catch (error) {
        console.error('[auth/login] post-response bookkeeping failed', error);
      }
    });

    const response = ok({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        phone: user.phone,
        avatarFileId: user.avatarFileId,
        platformRole: user.platformRole,
        locale: user.locale === 'en' ? 'en' : 'ar',
        timezone: user.timezone,
        patientProfileId: user.patientProfile?.id ?? null,
        doctorProfileId: user.doctorProfile?.id ?? null,
        sessionId: session.sessionId,
        memberships: user.memberships.map((membership) => ({
          organizationId: membership.organizationId,
        })),
      },
      token: session.token,
      expiresAt: session.expiresAt,
    });
    response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions());
    return response;
  } catch (error) {
    return handleError(error);
  }
}
