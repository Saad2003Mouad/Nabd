import { prisma } from '@nabd/db';
import { loginSchema } from '@nabd/contracts';
import {
  SESSION_COOKIE,
  createSession,
  getSessionByToken,
  sessionCookieOptions,
  verifyPassword,
} from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, rateLimit, readJson } from '@/lib/http';

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);
    rateLimit(`login:ip:${ip ?? 'unknown'}`, 30, 15 * 60_000);
    const input = loginSchema.parse(await readJson(request));
    rateLimit(`login:email:${input.email}`, 8, 15 * 60_000);

    const user = await prisma.user.findUnique({ where: { email: input.email } });
    const valid = user ? await verifyPassword(input.password, user.passwordHash) : false;

    if (!user || !valid || user.status !== 'ACTIVE') {
      return fail(401, 'INVALID_CREDENTIALS', 'البريد الإلكتروني أو كلمة المرور غير صحيحة');
    }

    const session = await createSession(user.id, user.platformRole, {
      ip,
      userAgent: request.headers.get('user-agent'),
    });

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await writeAudit({
      actorUserId: user.id,
      action: 'auth.login',
      entity: 'User',
      entityId: user.id,
      ip,
      userAgent: request.headers.get('user-agent'),
    });

    const sessionUser = await getSessionByToken(session.token);
    const response = ok({ user: sessionUser, token: session.token, expiresAt: session.expiresAt });
    response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions());
    return response;
  } catch (error) {
    return handleError(error);
  }
}
