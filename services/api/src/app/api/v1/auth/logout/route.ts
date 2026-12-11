import { getSessionFromRequest, revokeSession, SESSION_COOKIE, sessionCookieOptions } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, handleError, ok } from '@/lib/http';

export async function POST(request: Request) {
  try {
    const user = await getSessionFromRequest(request);
    if (user) {
      await revokeSession(user.sessionId);
      await writeAudit({
        actorUserId: user.id,
        action: 'auth.logout',
        entity: 'User',
        entityId: user.id,
        ip: clientIp(request),
        userAgent: request.headers.get('user-agent'),
      });
    }
    const response = ok({ signedOut: true });
    response.cookies.set(SESSION_COOKIE, '', { ...sessionCookieOptions(), maxAge: 0 });
    return response;
  } catch (error) {
    return handleError(error);
  }
}
