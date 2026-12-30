import { prisma } from '@nabd/db';
import { patientRegisterSchema } from '@nabd/contracts';
import { SESSION_COOKIE, createSession, getSessionByToken, hashPassword, sessionCookieOptions } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, enforceRateLimit, handleError, ok, readJson } from '@/lib/http';

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);
    await enforceRateLimit({ key: `register:ip:${ip ?? 'unknown'}`, limit: 10, windowMs: 60 * 60_000, failPolicy: 'closed' });
    const input = patientRegisterSchema.parse(await readJson(request));

    const passwordHash = await hashPassword(input.password);
    const user = await prisma.user.create({
      data: {
        email: input.email,
        phone: input.phone,
        name: `${input.firstName} ${input.lastName}`,
        passwordHash,
        locale: input.locale,
        patientProfile: { create: { countryCode: 'YE' } },
      },
      select: { id: true, email: true, name: true, platformRole: true },
    });

    const session = await createSession(user.id, user.platformRole, {
      ip,
      userAgent: request.headers.get('user-agent'),
    });

    await writeAudit({
      actorUserId: user.id,
      action: 'patient.registered',
      entity: 'User',
      entityId: user.id,
      ip,
      userAgent: request.headers.get('user-agent'),
    });

    const sessionUser = await getSessionByToken(session.token);
    const response = ok({ user: sessionUser, token: session.token, expiresAt: session.expiresAt }, { status: 201 });
    response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions());
    return response;
  } catch (error) {
    return handleError(error);
  }
}
